import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth";
import { ForbiddenError, NotFoundError } from "../../services/action.service";
import type { V1RouterDeps } from "./types";

const RejectActionSchema = z.object({ reason: z.string().trim().max(300).optional() });
const ApproveActionBodySchema = z.object({ expectedVersion: z.number().int().positive().optional() }).optional();

export function buildActionsRouter(deps: V1RouterDeps): Router {
  const r = Router();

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

  return r;
}
