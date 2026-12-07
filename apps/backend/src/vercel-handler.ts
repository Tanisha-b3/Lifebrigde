import type { IncomingMessage, ServerResponse } from "node:http";
import { createProductionApp } from "./bootstrap";

let appPromise: ReturnType<typeof createProductionApp> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (!appPromise) {
      appPromise = createProductionApp();
    }
    const { app } = await appPromise;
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
