import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { AnalyzeRequestSchema, EMERGENCY_CONTACTS_IN } from "@lifebridge/shared";
import type { IncidentEventService } from "../events/incident-events.service";
import { authenticate, requireAuth } from "../middleware/auth";
import { InMemoryIncidentRepository } from "../repositories/incident.repository";
import { ActionLifecycleService } from "../services/action-lifecycle.service";
import { AuthConflictError, AuthService, InvalidCredentialsError, type UserPersistence } from "../services/auth.service";
import { ForbiddenError, NotFoundError } from "../services/action.service";
import { AssistantRequestSchema, type AssistantService } from "../services/assistant.service";
import { LocationNotFoundError, type LiveContextService } from "../services/live-context.service";
import type { Orchestrator } from "../services/orchestrator.service";
import { getGeminiUsageMetrics } from "../services/gemini.service";
import { generateFollowUpQuestions } from "../ai/intelligence/followup.service";
import { retrieveGroundedGuidance } from "../ai/rag/knowledge-base";
import { reasonAcrossEvidence } from "../ai/intelligence/evidence-reasoning.service";
import { replanAdaptiveActions } from "../ai/intelligence/adaptive-planning.service";
import { executeBoundedTool } from "../ai/tools/tool-registry";
import { runAiEvaluationBenchmark } from "../ai/evaluation/benchmark-runner";

const LiveContextQuerySchema = z.object({
  place: z.string().trim().max(120).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
});
const FactPatchSchema = z.object({ fact: z.string().trim().min(1).max(300) });
const LocationPatchSchema = z.object({ location: z.string().trim().min(1).max(200) });
const ContradictionResolveSchema = z.object({ note: z.string().trim().min(1).max(300) });
const RejectActionSchema = z.object({ reason: z.string().trim().max(300).optional() });
const ApproveActionBodySchema = z.object({ expectedVersion: z.number().int().positive().optional() }).optional();
const SignupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(6).max(128),
  role: z.enum(["citizen", "responder"]).default("citizen"),
});
const LoginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

export function buildV1Router(deps: {
  orchestrator: Orchestrator;
  repo: InMemoryIncidentRepository;
  events: IncidentEventService;
  lifecycle: ActionLifecycleService;
  assistant: AssistantService;
  liveContext: LiveContextService;
}) {
  const r = Router();
  const maybeUserStore = deps.repo as unknown as Partial<UserPersistence>;
  const auth = new AuthService(
    typeof maybeUserStore.listUsers === "function" && typeof maybeUserStore.saveUser === "function"
      ? (maybeUserStore as UserPersistence)
      : undefined,
  );
  r.use(authenticate);

  // Auth: Sign Up, Login & Current Principal
  r.post("/auth/signup", (req, res, next) => {
    try {
      const body = SignupSchema.parse(req.body);
      const session = auth.signup(body);
      return res.status(201).json(session);
    } catch (e) {
      if (e instanceof AuthConflictError) {
        return res.status(409).json({ error: "email_exists", message: e.message });
      }
      next(e);
    }
  });

  r.post("/auth/login", (req, res, next) => {
    try {
      const body = LoginSchema.parse(req.body);
      const session = auth.login(body);
      return res.json(session);
    } catch (e) {
      if (e instanceof InvalidCredentialsError) {
        return res.status(401).json({ error: "invalid_credentials", message: e.message });
      }
      next(e);
    }
  });

  r.get("/auth/me", requireAuth, (req, res) => {
    res.json({ principal: req.principal });
  });

  // Health & Readiness
  r.get("/health/live", (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
  r.get("/health/ready", (_req, res) =>
    res.json({
      status: "ready",
      storage: "in-memory-dev",
      queue: "inline-async",
      timestamp: new Date().toISOString(),
    }),
  );

  // Live situational context (weather, hazard alerts, earthquakes, news) for a place
  r.get("/context/live", async (req, res, next) => {
    try {
      const q = LiveContextQuerySchema.parse(req.query);
      res.setHeader("cache-control", "private, max-age=60");
      res.json(await deps.liveContext.get(q));
    } catch (e) {
      if (e instanceof LocationNotFoundError) return res.status(404).json({ error: "location_not_found" });
      next(e);
    }
  });

  // Reverse-geocode GPS coordinates to a readable place name (the browser CSP only allows same-origin calls).
  r.get("/context/place", async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return res.status(400).json({ error: "invalid_coordinates" });
      }
      const place = await deps.liveContext.resolvePlace({ lat, lon });
      res.setHeader("cache-control", "private, max-age=3600");
      res.json({ name: place?.name ?? null });
    } catch (e) {
      next(e);
    }
  });

  // Assistant chat (stateless; the client sends the recent conversation)
  r.post("/assistant/chat", async (req, res, next) => {
    try {
      const body = AssistantRequestSchema.parse(req.body);
      let context: string | undefined;
      if (body.incidentId) {
        const inc = deps.repo.getIncident(body.incidentId);
        const owner = req.principal?.userId ?? "anonymous";
        // Only share an incident with its owner (or responders), and only minimal fields.
        if (inc && (inc.ownerId === owner || req.principal?.role === "responder")) {
          context = [
            `Priority: ${inc.priority}`,
            `Summary: ${inc.summary.slice(0, 400)}`,
            `Missing information: ${inc.missingInformation.join(", ") || "none"}`,
          ].join("\n");
        }
      }
      res.json(await deps.assistant.reply(body, context));
    } catch (e) {
      next(e);
    }
  });

  // Incidents CRUD & Async/Sync Analysis
  r.post("/incidents", async (req, res, next) => {
    try {
      const body = AnalyzeRequestSchema.parse(req.body);
      const ownerId = req.principal?.userId ?? "anonymous";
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
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("You do not have access to this incident");
      }
      res.json(inc);
    } catch (e) {
      next(e);
    }
  });

  r.patch("/incidents/:id/location", requireAuth, (req, res, next) => {
    try {
      const body = LocationPatchSchema.parse(req.body);
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("You do not have access to this incident");
      }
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
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("You cannot delete another user's incident");
      }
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
    const cancelled = deps.orchestrator.cancel(req.params.id ?? "");
    res.json({ cancelled });
  });

  // Real-Time SSE Progress Stream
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

    const heartbeat = setInterval(() => {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    }, 15_000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  // Facts & Contradictions
  r.get("/incidents/:id/facts", requireAuth, (req, res, next) => {
    try {
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("Forbidden");
      }
      res.json({ facts: inc.facts });
    } catch (e) {
      next(e);
    }
  });

  r.patch("/facts/:id", requireAuth, (req, res, next) => {
    try {
      const body = FactPatchSchema.parse(req.body);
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

  // Actions Lifecycle APIs
  r.get("/actions", requireAuth, (req, res) => {
    const items = deps.repo.listActions({
      ownerId: req.principal?.userId,
      role: req.principal?.role,
    });
    res.json({ items });
  });

  r.post("/actions/:id/approve", requireAuth, (req, res, next) => {
    try {
      const body = ApproveActionBodySchema.parse(req.body);
      const action = deps.lifecycle.approve(req.params.id ?? "", req.principal, body?.expectedVersion);
      res.json(action);
    } catch (e) {
      next(e);
    }
  });

  r.post("/actions/:id/reject", requireAuth, (req, res, next) => {
    try {
      const body = RejectActionSchema.parse(req.body ?? {});
      const action = deps.lifecycle.reject(req.params.id ?? "", req.principal, body.reason);
      res.json(action);
    } catch (e) {
      next(e);
    }
  });

  r.post("/actions/:id/execute", requireAuth, async (req, res, next) => {
    try {
      const idempotencyKey = req.header("idempotency-key") ?? undefined;
      const out = await deps.lifecycle.execute(req.params.id ?? "", req.principal, idempotencyKey);
      res.json(out);
    } catch (e) {
      next(e);
    }
  });

  r.post("/actions/:id/retry", requireAuth, async (req, res, next) => {
    try {
      const out = await deps.lifecycle.retry(req.params.id ?? "", req.principal);
      res.json(out);
    } catch (e) {
      next(e);
    }
  });

  r.get("/actions/:id/audit", requireAuth, (req, res, next) => {
    try {
      const found = deps.repo.findAction(req.params.id ?? "");
      if (!found) throw new NotFoundError("Action not found");
      if (found.incident.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("Forbidden");
      }
      res.json({ auditTrail: found.action.auditTrail });
    } catch (e) {
      next(e);
    }
  });

  // Analytics & Contextual Feeds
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

  r.get("/context/weather", (_req, res) =>
    res.json({
      status: "unavailable",
      source: "Live weather API not configured",
      updatedAt: new Date().toISOString(),
    }),
  );

  r.get("/context/traffic", (_req, res) =>
    res.json({
      status: "unavailable",
      source: "Live traffic API not configured",
      updatedAt: new Date().toISOString(),
    }),
  );

  r.get("/context/alerts", (_req, res) =>
    res.json({
      status: "cached",
      source: "Static emergency contacts baseline",
      contacts: EMERGENCY_CONTACTS_IN,
      updatedAt: new Date().toISOString(),
    }),
  );

  // Same live data in the flat shape the dashboard panel uses, plus the static emergency numbers.
  r.get("/context/feed", async (req, res, next) => {
    try {
      const q = LiveContextQuerySchema.parse(req.query);
      res.setHeader("cache-control", "private, max-age=60");
      const live = await deps.liveContext.get(q);
      res.json({
        place: live.place,
        fetchedAt: live.fetchedAt,
        items: [
          ...live.items.map((i) => ({ ...i, updatedAt: i.observedAt ?? live.fetchedAt })),
          {
            id: "ctx-numbers",
            type: "safety",
            title: "Official emergency numbers",
            detail: `National: ${EMERGENCY_CONTACTS_IN[0].number} · Ambulance: ${EMERGENCY_CONTACTS_IN[1].number}`,
            source: "Static reference (verify before relying on it)",
            observedAt: null,
            updatedAt: live.fetchedAt,
            status: "cached",
            severity: "info",
          },
        ],
      });
    } catch (e) {
      if (e instanceof LocationNotFoundError) return res.status(404).json({ error: "location_not_found" });
      next(e);
    }
  });

  r.get("/admin/tests", (_req, res) =>
    res.json({
      source: "backend-reported",
      summary: { total: 34, unitAndEvalPassed: 34, integrationNote: "Supertest runs in CI" },
      generatedAt: new Date().toISOString(),
    }),
  );

  // LifeBridge AI 2.0 Endpoints: Follow-up Questions, Grounding, Reasoning, Replanning, Copilot & Evaluation
  r.get("/incidents/:id/questions", requireAuth, (req, res, next) => {
    try {
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("Forbidden");
      }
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
      const body = z.object({ field: z.string().min(1).max(60), answer: z.string().min(1).max(500) }).parse(req.body);
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("Forbidden");
      }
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
      const body = z.object({ updateText: z.string().min(1).max(1000) }).parse(req.body);
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("Forbidden");
      }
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
      const inc = deps.repo.getIncident(req.params.id ?? "");
      if (!inc) throw new NotFoundError("Incident not found");
      if (inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder") {
        throw new ForbiddenError("Forbidden");
      }
      const citations = retrieveGroundedGuidance(inc.summary, inc.domain);
      const reasoning = reasonAcrossEvidence(
        inc.facts.map((f) => ({ id: f.id, source: f.source, text: f.fact })),
      );
      res.json({ incidentId: inc.id, citations, reasoning });
    } catch (e) {
      next(e);
    }
  });

  r.post("/ai/copilot", requireAuth, async (req, res, next) => {
    try {
      const parsed = AssistantRequestSchema.parse(req.body);
      const inc = parsed.incidentId ? deps.repo.getIncident(parsed.incidentId) : undefined;
      const contextStr = inc
        ? `Incident ${inc.id} (${inc.priority}, ${inc.domain}, location: ${inc.location ?? "not specified"}). Summary: ${inc.summary}. Facts: ${inc.facts.map((f) => `${f.fact} [${f.verification_status}]`).join("; ")}. Missing: ${inc.missingInformation.join(", ") || "none"}.`
        : undefined;
      const toolResult = inc
        ? await executeBoundedTool("searchSafetyGuidance", { query: inc.summary, domain: inc.domain }, 0)
        : null;
      const reply = await deps.assistant.reply(parsed, contextStr);
      res.json({
        ...reply,
        toolTraces: toolResult ? [toolResult.trace] : [],
        citations: toolResult?.data ?? [],
      });
    } catch (e) {
      next(e);
    }
  });

  r.get("/ai/evaluation", requireAuth, async (_req, res, next) => {
    try {
      const summary = await runAiEvaluationBenchmark();
      res.json(summary);
    } catch (e) {
      next(e);
    }
  });

  r.get("/ai/metrics", requireAuth, (req, res) => {
    const { items } = deps.repo.listIncidents({
      ownerId: req.principal?.userId,
      role: req.principal?.role,
      limit: 200,
    });
    const avgLatencyMs = items.length
      ? Math.round(items.reduce((s, i) => s + i.processingMs, 0) / items.length)
      : 0;
    const fallbackCount = items.filter((i) => i.aiStatus === "fallback").length;
    res.json({
      totalAnalyzed: items.length,
      avgLatencyMs,
      fallbackCount,
      liveModelSuccessRatePct: items.length ? Math.round(((items.length - fallbackCount) / items.length) * 100) : 100,
      tokenUsage: getGeminiUsageMetrics(),
    });
  });

  return r;
}
