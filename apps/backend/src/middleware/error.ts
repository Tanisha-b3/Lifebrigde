import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { InvalidStateTransitionError } from "../services/action-lifecycle.service";
import { ForbiddenError, NotFoundError } from "../services/action.service";
import { InvalidFileError } from "../services/orchestrator.service";

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: "not_found" });
};

/** Centralised error mapping. Internal details are never leaked to clients. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Express needs the 4-arg signature
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "invalid_request",
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }
  if (err instanceof InvalidFileError) return res.status(400).json({ error: "invalid_file", message: err.message });
  if (err instanceof ForbiddenError) return res.status(403).json({ error: "forbidden", message: err.message });
  if (err instanceof NotFoundError) return res.status(404).json({ error: "not_found", message: err.message });
  if (err instanceof InvalidStateTransitionError) {
    return res.status(409).json({ error: "invalid_state_transition", message: err.message });
  }
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "payload_too_large" });
  console.error("unhandled error", err instanceof Error ? err.name : "unknown");
  return res.status(500).json({
    error: "internal_error",
    message: "Something went wrong. If this is an emergency, call 112.",
  });
};
