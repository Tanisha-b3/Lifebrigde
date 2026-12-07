import type { IncomingMessage, ServerResponse } from "node:http";
import { createApp } from "./app";
import { loadConfig } from "./config";
import { PersistentIncidentRepository } from "./repositories/persistent.repository";
import { PostgresStore } from "./repositories/postgres.store";
import { createGeminiClient } from "./services/gemini.service";
import { LiveContextService } from "./services/live-context.service";

let appPromise: Promise<ReturnType<typeof createApp>> | null = null;

async function getApp(): Promise<ReturnType<typeof createApp>> {
  const config = loadConfig();
  const model = config.geminiApiKey ? createGeminiClient(config.geminiApiKey, config.geminiModel) : null;

  let repo: PersistentIncidentRepository | undefined;
  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl && !/localhost|127\.0\.0\.1/.test(databaseUrl)) {
    const retentionDays = Number(process.env.DATA_RETENTION_DAYS ?? 7);
    try {
      repo = new PersistentIncidentRepository(new PostgresStore(databaseUrl, retentionDays));
      await repo.hydrate();
    } catch (err) {
      console.warn("Postgres hydrate failed in serverless handler, using in-memory fallback:", err);
      repo = undefined;
    }
  }

  const liveContext = new LiveContextService();
  return createApp({ config, model, repo, liveContext });
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (!appPromise) {
      appPromise = getApp();
    }
    const app = await appPromise;
    const expressHandler = app as unknown as (r: IncomingMessage, s: ServerResponse) => void;
    expressHandler(req, res);
  } catch (err) {
    console.error("Vercel handler error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          error: "serverless_invocation_failed",
          message: err instanceof Error ? err.message : "Unknown error",
        }),
      );
    }
  }
}
