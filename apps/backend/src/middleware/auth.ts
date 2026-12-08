import type { RequestHandler } from "express";
import type { Principal, Role } from "../services/action.service";
import { verifySessionToken } from "../services/auth.service";

declare module "express-serve-static-core" {
  interface Request {
    principal: Principal | null;
  }
}

const ROLES: Role[] = ["user", "responder"];

/**
 * Supports signed session tokens ("Bearer lb.<payload>.<sig>")
 * as well as dev-stub tokens ("Bearer <role>:<userId>") for tests.
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.header("authorization") ?? "";
  if (header.startsWith("Bearer lb.")) {
    const verified = verifySessionToken(header.slice("Bearer ".length).trim());
    req.principal = verified ? { role: verified.role, userId: verified.id } : null;
    return next();
  }

  if (process.env.NODE_ENV !== "production" && process.env.AUTH_MODE !== "strict") {
    const m = /^Bearer (\w+):([\w-]{1,64})$/.exec(header);
    const role = m?.[1] as Role | undefined;
    req.principal = m && role && ROLES.includes(role) ? { role, userId: m[2]! } : null;
  } else {
    req.principal = null;
  }
  next();
};

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!req.principal) return res.status(401).json({ error: "unauthenticated" });
  next();
};

export function requireRole(role: Role): RequestHandler {
  return (req, res, next) => {
    if (!req.principal) return res.status(401).json({ error: "unauthenticated" });
    if (req.principal.role !== role) {
      return res.status(403).json({ error: "forbidden", message: `Only ${role}s can perform this action` });
    }
    next();
  };
}
