import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-2.5-flash"),
  AUTH_MODE: z.enum(["dev", "disabled"]).default("dev"),
  ALLOWED_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  STORAGE_DRIVER: z.enum(["local", "gcs"]).default("local"),
  STORAGE_DIR: z.string().default(".lifebridge-storage"),
  DATA_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(7),
});

export type ValidatedEnv = z.infer<typeof EnvSchema>;

export function loadValidatedEnv(env: NodeJS.ProcessEnv = process.env): ValidatedEnv {
  return EnvSchema.parse({
    PORT: env.PORT,
    GEMINI_API_KEY: env.GEMINI_API_KEY || undefined,
    GEMINI_MODEL: env.GEMINI_MODEL,
    AUTH_MODE: env.AUTH_MODE,
    ALLOWED_ORIGIN: env.ALLOWED_ORIGIN,
    DATABASE_URL: env.DATABASE_URL || undefined,
    REDIS_URL: env.REDIS_URL || undefined,
    STORAGE_DRIVER: env.STORAGE_DRIVER,
    STORAGE_DIR: env.STORAGE_DIR,
    DATA_RETENTION_DAYS: env.DATA_RETENTION_DAYS,
  });
}
