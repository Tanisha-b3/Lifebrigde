export interface Config {
  port: number;
  geminiApiKey: string | undefined;
  geminiModel: string;
  authMode: "dev" | "disabled";
  allowedOrigin: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 8787),
    geminiApiKey: env.GEMINI_API_KEY || undefined,
    geminiModel: env.GEMINI_MODEL ?? "gemini-2.5-flash",
    authMode: env.AUTH_MODE === "disabled" ? "disabled" : "dev",
    allowedOrigin: env.ALLOWED_ORIGIN ?? "http://localhost:5173",
  };
}
