import type { RequestHandler } from "express";
import { AnalyzeRequestSchema } from "@lifebridge/shared";
import { ApproveParamsSchema } from "../validators/schemas";
import type { ActionService } from "../services/action.service";
import type { Orchestrator } from "../services/orchestrator.service";

export const analyzeController =
  (orchestrator: Orchestrator): RequestHandler =>
  async (req, res, next) => {
    try {
      const body = AnalyzeRequestSchema.parse(req.body);
      // Anonymous callers are allowed to get help; ownership is per-session id.
      const ownerId = req.principal?.userId ?? "anonymous";
      res.json(await orchestrator.analyze(body, ownerId));
    } catch (e) {
      next(e);
    }
  };

export const approveController =
  (actions: ActionService): RequestHandler =>
  (req, res, next) => {
    try {
      const params = ApproveParamsSchema.parse(req.params);
      res.json(actions.approve({ ...params, principal: req.principal }));
    } catch (e) {
      next(e);
    }
  };
