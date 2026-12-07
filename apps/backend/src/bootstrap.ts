import { createApp } from "./app";
import { loadConfig } from "./config";
import { PersistentIncidentRepository } from "./repositories/persistent.repository";
import { PostgresStore } from "./repositories/postgres.store";
import { createGeminiClient } from "./services/gemini.service";
import { LiveContextService } from "./services/live-context.service";

export async function createProductionApp(opts?: {
  startRepoLoop?: boolean;
  warmUpContext?: boolean;
}): Promise<{
  app: ReturnType<typeof createApp>;
  config: ReturnType<typeof loadConfig>;
  repo?: PersistentIncidentRepository;
}> {
  const config = loadConfig();
  const model = config.geminiApiKey ? createGeminiClient(config.geminiApiKey, config.geminiModel) : null;
  if (!model) console.warn("GEMINI_API_KEY not set: running with rule-based fallback only.");

  let repo: PersistentIncidentRepository | undefined;
  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl && !/localhost|127\.0\.0\.1/.test(databaseUrl)) {
    const retentionDays = Number(process.env.DATA_RETENTION_DAYS ?? 7);
    try {
      repo = new PersistentIncidentRepository(new PostgresStore(databaseUrl, retentionDays));
      const loaded = await repo.hydrate();
      if (opts?.startRepoLoop) repo.start();
      console.log(`Neon persistence enabled (${loaded} records loaded, ${retentionDays}-day retention).`);
    } catch (err) {
      console.warn("Database unreachable: falling back to in-memory storage (data will not persist).", err);
      repo = undefined;
    }
  } else {
    console.warn("No remote DATABASE_URL: using in-memory storage.");
  }

  const liveContext = new LiveContextService();
  if (opts?.warmUpContext) liveContext.warmUp();

  return {
    app: createApp({ config, model, repo, liveContext }),
    config,
    repo,
  };
}
