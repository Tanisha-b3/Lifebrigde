import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Prefer apps/backend/.env, falling back to repo-root .env.
// Real environment variables always win over the file.
const backendEnvPath = fileURLToPath(new URL("../../.env", import.meta.url));
const rootEnvPath = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(backendEnvPath)) process.loadEnvFile(backendEnvPath);
else if (existsSync(rootEnvPath)) process.loadEnvFile(rootEnvPath);

const { createApp } = await import("./app");
const { loadConfig } = await import("./config");
const { PersistentIncidentRepository } = await import("./repositories/persistent.repository");
const { PostgresStore } = await import("./repositories/postgres.store");
const { LiveContextService } = await import("./services/live-context.service");
const { createGeminiClient } = await import("./services/gemini.service");

const config = loadConfig();
const model = config.geminiApiKey ? createGeminiClient(config.geminiApiKey, config.geminiModel) : null;
if (!model) console.warn("GEMINI_API_KEY not set: running with rule-based fallback only.");

let repo: InstanceType<typeof PersistentIncidentRepository> | undefined;
const databaseUrl = process.env.DATABASE_URL;
if (databaseUrl && !/localhost|127\.0\.0\.1/.test(databaseUrl)) {
  const retentionDays = Number(process.env.DATA_RETENTION_DAYS ?? 7);
  try {
    repo = new PersistentIncidentRepository(new PostgresStore(databaseUrl, retentionDays));
    const loaded = await repo.hydrate();
    repo.start();
    console.log(`Neon persistence enabled (${loaded} records loaded, ${retentionDays}-day retention).`);
  } catch {
    repo = undefined;
    console.warn("Database unreachable: falling back to in-memory storage (data will not persist).");
  }
} else {
  console.warn("No remote DATABASE_URL: using in-memory storage.");
}

const liveContext = new LiveContextService();
liveContext.warmUp();

const server = createApp({ config, model, repo, liveContext }).listen(config.port, () =>
  console.log(`LifeBridge API listening on :${config.port}`),
);

const shutdown = () => {
  server.close();
  void (repo?.stop() ?? Promise.resolve()).finally(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
