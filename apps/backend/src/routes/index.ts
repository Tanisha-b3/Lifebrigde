import { Router } from "express";
import { analyzeController, approveController } from "../controllers/incident.controller";
import { authenticate, requireAuth, requireRole } from "../middleware/auth";
import type { ActionService } from "../services/action.service";
import type { Orchestrator } from "../services/orchestrator.service";
import { openApiSpec } from "./openapi";

export function buildRouter(orchestrator: Orchestrator, actions: ActionService) {
  const r = Router();
  r.use(authenticate);
  r.get("/", (_req, res) =>
    res.json({
      service: "LifeBridge AI API",
      status: "ok",
      endpoints: {
        health: "/health",
        openapi: "/openapi.json",
        v1: "/api/v1",
      },
    }),
  );
  r.get("/health", (_req, res) => res.json({ status: "ok" }));
  r.get("/openapi.json", (_req, res) => res.json(openApiSpec));
  r.post("/api/incidents/analyze", requireRole("user"), analyzeController(orchestrator));
  r.post(
    "/api/incidents/:incidentId/actions/:actionId/approve",
    requireAuth,
    approveController(actions),
  );
  return r;
}
