import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { LocalDevStorageAdapter } from "./adapters/storage/storage.adapter";
import type { Config } from "./config";
import { IncidentEventService } from "./events/incident-events.service";
import { errorHandler, notFound } from "./middleware/error";
import { requestIdMiddleware } from "./middleware/request-id.middleware";
import { InMemoryIncidentRepository } from "./repositories/incident.repository";
import type { ActionRepository } from "./repositories/memory.repository";
import { buildRouter } from "./routes";
import { buildV1Router } from "./routes/v1";
import { ActionLifecycleService } from "./services/action-lifecycle.service";
import { ActionService } from "./services/action.service";
import { AssistantService } from "./services/assistant.service";
import type { ModelClient } from "./services/gemini.service";
import { LiveContextService } from "./services/live-context.service";
import { Orchestrator } from "./services/orchestrator.service";

export function createApp(opts: {
  config: Pick<Config, "allowedOrigin">;
  model: ModelClient | null;
  repo?: ActionRepository;
  rateLimitMax?: number;
  liveContext?: LiveContextService;
}) {
  const incidentRepo =
    opts.repo instanceof InMemoryIncidentRepository ? opts.repo : new InMemoryIncidentRepository();
  const repo = opts.repo ?? incidentRepo;
  const events = new IncidentEventService();
  const storage = new LocalDevStorageAdapter();
  const lifecycle = new ActionLifecycleService(incidentRepo);

  const app = express();
  app.disable("x-powered-by");
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(cors({ origin: opts.config.allowedOrigin }));
  app.use(express.json({ limit: "20mb" }));
  app.use(
    rateLimit({ windowMs: 60_000, limit: opts.rateLimitMax ?? 300, standardHeaders: true, legacyHeaders: false }),
  );
  const orchestrator = new Orchestrator(
    opts.model,
    repo,
    { info: (msg, meta) => console.log(msg, JSON.stringify(meta)) },
    events,
    storage,
  );

  // Legacy routes (retained for backward compatibility)
  app.use(buildRouter(orchestrator, new ActionService(repo)));
  // Versioned production API routes
  app.use("/api/v1", buildV1Router({ orchestrator, repo: incidentRepo, events, lifecycle, assistant: new AssistantService(opts.model), liveContext: opts.liveContext ?? new LiveContextService() }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
