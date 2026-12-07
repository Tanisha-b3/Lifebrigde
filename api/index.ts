import type { IncomingMessage, ServerResponse } from "node:http";
import { createApp } from "../apps/backend/src/app";
import { loadConfig } from "../apps/backend/src/config";
import { PersistentIncidentRepository } from "../apps/backend/src/repositories/persistent.repository";
import { PostgresStore } from "../apps/backend/src/repositories/postgres.store";
import { createGeminiClient } from "../apps/backend/src/services/gemini.service";
import { LiveContextService } from "../apps/backend/src/services/live-context.service";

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
    } catch {
      repo = undefined;
    }
  }

  const liveContext = new LiveContextService();
  return createApp({ config, model, repo, liveContext });
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!appPromise) {
    appPromise = getApp();
  }
  const app = await appPromise;
  const expressHandler = app as unknown as (r: IncomingMessage, s: ServerResponse) => void;
  expressHandler(req, res);
}
