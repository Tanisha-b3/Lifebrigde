import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { AnalyzeRequestSchema } from "@lifebridge/shared";
import { replanAdaptiveActions } from "../../ai/intelligence/adaptive-planning.service";
import { reasonAcrossEvidence } from "../../ai/intelligence/evidence-reasoning.service";
import { generateFollowUpQuestions } from "../../ai/intelligence/followup.service";
import { retrieveGroundedGuidance } from "../../ai/rag/knowledge-base";
import { requireAuth, requireRole } from "../../middleware/auth";
import { InvalidStateTransitionError } from "../../services/action-lifecycle.service";
import { NotFoundError } from "../../services/action.service";
import { getAuthorizedIncident, type V1RouterDeps } from "./types";

const FactPatchSchema = z.object({ fact: z.string().trim().min(1).max(300) });
const LocationPatchSchema = z.object({ location: z.string().trim().min(1).max(200) });
const ContradictionResolveSchema = z.object({ note: z.string().trim().min(1).max(300) });
const AnswerSchema = z.object({ field: z.string().min(1).max(60), answer: z.string().min(1).max(500) });
const ReplanSchema = z.object({ updateText: z.string().min(1).max(1000) });
const ResponseSchema = z.object({ message: z.string().trim().min(1).max(2000) });

export function buildIncidentsRouter(deps: V1RouterDeps): Router {
  const r = Router();

  r.post("/incidents", requireRole("user"), async (req, res, next) => {
    try {
      const body = AnalyzeRequestSchema.parse(req.body);
      const ownerId = req.principal!.userId;
      const asyncMode = req.query.async === "true";

      if (asyncMode) {
        const incidentId = `LB-${randomUUID().slice(0, 8).toUpperCase()}`;
        void deps.orchestrator.analyze(body, ownerId, { incidentId }).catch(() => undefined);
        return res.status(202).json({
          incidentId,
          status: "analyzing",
          eventsUrl: `/api/v1/incidents/${incidentId}/events`,
        });
      }

      const result = await deps.orchestrator.analyze(body, ownerId);
      return res.status(201).json(result);
    } catch (e) {
      next(e);
    }
  });

  r.get("/incidents", requireAuth, (req, res) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const list = deps.repo.listIncidents({
      ownerId: req.principal?.userId,
      role: req.principal?.role,
      limit,
      offset,
    });
    res.json({ ...list, limit, offset });
  });

  r.get("/incidents/:id", requireAuth, (req, res, next) => {
    try {
      res.json(getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal));
    } catch (e) {
      next(e);
    }
  });

  r.post("/incidents/:id/responses", requireRole("responder"), (req, res, next) => {
    try {
      const { message } = ResponseSchema.parse(req.body);
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      const response = { id: randomUUID(), responderId: req.principal!.userId, message, createdAt: new Date().toISOString() };
      inc.responses = [...(inc.responses ?? []), response];
      if (inc.reviewStatus !== "approved") inc.reviewStatus = "responded";
      inc.updatedAt = response.createdAt;
      deps.repo.appendAudit({ incidentId: inc.id, event: "RESPONDER_REPLIED", actor: response.responderId, detail: message });
      deps.repo.saveIncident(inc);
      res.status(201).json(inc);
    } catch (e) {
      next(e);
    }
  });

  r.post("/incidents/:id/approve", requireRole("responder"), (req, res, next) => {
    try {
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      if (inc.reviewStatus === "approved") return res.json(inc);
      if (!inc.responses?.length) throw new InvalidStateTransitionError("Respond to the incident before approving it");
      inc.reviewStatus = "approved";
      inc.approvedBy = req.principal!.userId;
      inc.approvedAt = new Date().toISOString();
      inc.updatedAt = inc.approvedAt;
      deps.repo.appendAudit({ incidentId: inc.id, event: "INCIDENT_APPROVED", actor: inc.approvedBy, detail: "Incident reviewed and approved by responder" });
      deps.repo.saveIncident(inc);
      res.json(inc);
    } catch (e) {
      next(e);
    }
  });

  r.patch("/incidents/:id/location", requireAuth, (req, res, next) => {
    try {
      const body = LocationPatchSchema.parse(req.body);
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      inc.location = body.location;
      inc.updatedAt = new Date().toISOString();
      deps.repo.appendAudit({
        incidentId: inc.id,
        event: "LOCATION_CONFIRMED",
        actor: req.principal?.userId ?? "unknown",
        detail: "User confirmed/updated incident location",
      });
      res.json({ incidentId: inc.id, location: inc.location, updatedAt: inc.updatedAt });
    } catch (e) {
      next(e);
    }
  });

  r.delete("/incidents/:id", requireAuth, (req, res, next) => {
    try {
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      deps.repo.deleteIncident(inc.id);
      deps.repo.appendAudit({
        incidentId: inc.id,
        event: "INCIDENT_DELETED",
        actor: req.principal?.userId ?? "unknown",
        detail: "Incident deleted by owner",
      });
      res.json({ deleted: true, incidentId: inc.id });
    } catch (e) {
      next(e);
    }
  });

  r.post("/incidents/:id/cancel", (req, res) => {
    res.json({ cancelled: deps.orchestrator.cancel(req.params.id ?? "") });
  });

  r.get("/incidents/:id/events", (req, res) => {
    const incidentId = req.params.id ?? "";
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const lastEventIdHeader = req.header("last-event-id");
    const lastEventId = lastEventIdHeader ? Number(lastEventIdHeader) : undefined;
    for (const evt of deps.events.getReplay(incidentId, lastEventId)) {
      res.write(`id: ${evt.id}\nevent: ${evt.event}\ndata: ${JSON.stringify(evt)}\n\n`);
    }

    const unsubscribe = deps.events.subscribe(incidentId, (evt) => {
      res.write(`id: ${evt.id}\nevent: ${evt.event}\ndata: ${JSON.stringify(evt)}\n\n`);
      if (evt.event === "analysis.completed" || evt.event === "analysis.failed" || evt.event === "analysis.cancelled") {
        res.end();
      }
    });

    const heartbeat = setInterval(() => res.write(`: heartbeat ${Date.now()}\n\n`), 15_000);
    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  r.get("/incidents/:id/facts", requireAuth, (req, res, next) => {
    try {
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      res.json({ facts: inc.facts });
    } catch (e) {
      next(e);
    }
  });

  r.patch("/facts/:id", requireAuth, (req, res, next) => {
    try {
      const body = FactPatchSchema.parse(req.body);
      const incident = deps.repo.listIncidents({ limit: Number.MAX_SAFE_INTEGER }).items.find((inc) => inc.facts.some((fact) => fact.id === req.params.id));
      if (!incident) throw new NotFoundError("Fact not found");
      getAuthorizedIncident(deps.repo, incident.id, req.principal);
      const updated = deps.repo.updateFact(req.params.id ?? "", body.fact, req.principal?.userId ?? "unknown");
      if (!updated) throw new NotFoundError("Fact not found");
      res.json(updated);
    } catch (e) {
      next(e);
    }
  });

  r.post("/contradictions/:id/resolve", requireAuth, (req, res, next) => {
    try {
      const body = ContradictionResolveSchema.parse(req.body);
      const incident = deps.repo.listIncidents({ limit: Number.MAX_SAFE_INTEGER }).items.find((inc) => inc.contradictions.some((item) => item.id === req.params.id));
      if (!incident) throw new NotFoundError("Contradiction not found");
      getAuthorizedIncident(deps.repo, incident.id, req.principal);
      const resolved = deps.repo.resolveContradiction(
        req.params.id ?? "",
        body.note,
        req.principal?.userId ?? "unknown",
      );
      if (!resolved) throw new NotFoundError("Contradiction not found");
      res.json(resolved);
    } catch (e) {
      next(e);
    }
  });

  r.get("/incidents/:id/questions", requireAuth, (req, res, next) => {
    try {
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      const questions = generateFollowUpQuestions({
        domain: inc.domain,
        text: inc.summary,
        location: inc.location,
        missingInformation: inc.missingInformation,
        factIds: inc.facts.map((f) => f.id),
      });
      res.json({ incidentId: inc.id, questions });
    } catch (e) {
      next(e);
    }
  });

  r.post("/incidents/:id/answers", requireAuth, (req, res, next) => {
    try {
      const body = AnswerSchema.parse(req.body);
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      const plan = replanAdaptiveActions({
        domain: inc.domain,
        previousPriority: inc.priority,
        updatedText: `${inc.summary}. Clarification (${body.field}): ${body.answer}`,
        location: body.field === "location" ? body.answer : inc.location,
        existingActions: inc.actions.map((a) => ({ id: a.id, type: a.type, status: a.status })),
      });
      res.json({ incidentId: inc.id, accepted: true, field: body.field, plan });
    } catch (e) {
      next(e);
    }
  });

  r.post("/incidents/:id/replan", requireAuth, (req, res, next) => {
    try {
      const body = ReplanSchema.parse(req.body);
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      const plan = replanAdaptiveActions({
        domain: inc.domain,
        previousPriority: inc.priority,
        updatedText: `${inc.summary}. Update: ${body.updateText}`,
        location: inc.location,
        existingActions: inc.actions.map((a) => ({ id: a.id, type: a.type, status: a.status })),
      });
      res.json({ incidentId: inc.id, plan });
    } catch (e) {
      next(e);
    }
  });

  r.get("/incidents/:id/grounding", requireAuth, (req, res, next) => {
    try {
      const inc = getAuthorizedIncident(deps.repo, req.params.id ?? "", req.principal);
      const citations = retrieveGroundedGuidance(inc.summary, inc.domain);
      const reasoning = reasonAcrossEvidence(
        inc.facts.map((f) => ({ id: f.id, source: f.source, text: f.fact })),
      );
      res.json({ incidentId: inc.id, citations, reasoning });
    } catch (e) {
      next(e);
    }
  });

  r.get("/analytics/overview", requireAuth, (req, res) => {
    const { items } = deps.repo.listIncidents({
      ownerId: req.principal?.userId,
      role: req.principal?.role,
      limit: 200,
    });
    const urgent = items.filter((i) => i.priority === "urgent").length;
    const avgProcessingMs = items.length
      ? Math.round(items.reduce((sum, i) => sum + i.processingMs, 0) / items.length)
      : 0;
    res.json({
      totalIncidents: items.length,
      urgentIncidents: urgent,
      avgProcessingMs,
      auditEventsCount: deps.repo.getAuditLogs(200).length,
    });
  });

  return r;
}
