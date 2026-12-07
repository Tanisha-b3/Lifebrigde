import { Router } from "express";
import { authenticate } from "../middleware/auth";
import { buildActionsRouter } from "./v1/actions.routes";
import { buildAiRouter } from "./v1/ai.routes";
import { buildAuthAndHealthRouter } from "./v1/auth.routes";
import { buildContextRouter } from "./v1/context.routes";
import { buildIncidentsRouter } from "./v1/incidents.routes";
import type { V1RouterDeps } from "./v1/types";

export function buildV1Router(deps: V1RouterDeps) {
  const r = Router();
  r.use(authenticate);
  r.use(buildAuthAndHealthRouter(deps));
  r.use(buildContextRouter(deps));
  r.use(buildIncidentsRouter(deps));
  r.use(buildActionsRouter(deps));
  r.use(buildAiRouter(deps));
  return r;
}
