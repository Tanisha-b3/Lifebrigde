import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Prefer apps/backend/.env, falling back to repo-root .env.
// Real environment variables always win over the file.
const backendEnvPath = fileURLToPath(new URL("../../.env", import.meta.url));
const rootEnvPath = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(backendEnvPath)) process.loadEnvFile(backendEnvPath);
else if (existsSync(rootEnvPath)) process.loadEnvFile(rootEnvPath);

const { createProductionApp } = await import("./bootstrap");

const { app, config, repo } = await createProductionApp({
  startRepoLoop: true,
  warmUpContext: true,
});

const server = app.listen(config.port, () => console.log(`LifeBridge API listening on :${config.port}`));

const shutdown = () => {
  server.close();
  void repo?.stop().finally(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
