import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

declare module "express-serve-static-core" {
  interface Request {
    requestId?: string;
  }
}

/** Attaches a correlation X-Request-Id header and logs metadata-only request duration. */
export const requestIdMiddleware: RequestHandler = (req, res, next) => {
  const incoming = req.header("x-request-id");
  const requestId = incoming && incoming.length <= 64 ? incoming : randomUUID();
  req.requestId = requestId;
  res.setHeader("x-request-id", requestId);

  const started = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - started;
    // Never log request bodies, tokens, or sensitive medical content.
    if (process.env.NODE_ENV !== "test") {
      console.log(
        JSON.stringify({
          level: "info",
          requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs,
        }),
      );
    }
  });
  next();
};
