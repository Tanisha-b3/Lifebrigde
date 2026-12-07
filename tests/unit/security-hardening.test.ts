import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { authenticate } from "../../apps/backend/src/middleware/auth";
import { AuthService } from "../../apps/backend/src/services/auth.service";

const ROOT = path.resolve(__dirname, "../..");

function collectSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      out.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("Security hardening & secret hygiene", () => {
  it("blocks dev-stub Bearer tokens when NODE_ENV=production or AUTH_MODE=strict", () => {
    const authService = new AuthService();
    const prevNodeEnv = process.env.NODE_ENV;
    const prevAuthMode = process.env.AUTH_MODE;

    try {
      process.env.NODE_ENV = "production";
      process.env.AUTH_MODE = "dev";
      const reqProd = { header: () => "Bearer responder:attacker-1", principal: null } as unknown as Request;
      authenticate(reqProd, {} as Response, (() => {}) as NextFunction);
      expect(reqProd.principal).toBeNull();

      process.env.NODE_ENV = "development";
      process.env.AUTH_MODE = "strict";
      const reqStrict = { header: () => "Bearer responder:attacker-1", principal: null } as unknown as Request;
      authenticate(reqStrict, {} as Response, (() => {}) as NextFunction);
      expect(reqStrict.principal).toBeNull();

      // Valid HMAC token still authenticates in strict/production mode
      const { user, token } = authService.signup({
        name: "Responder",
        email: "resp-hardening@example.com",
        password: "strong-password-123",
        role: "responder",
      });
      const reqValid = { header: () => `Bearer ${token}`, principal: null } as unknown as Request;
      authenticate(reqValid, {} as Response, (() => {}) as NextFunction);
      expect(reqValid.principal?.userId).toBe(user.id);
      expect(reqValid.principal?.role).toBe("responder");
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.AUTH_MODE = prevAuthMode;
    }
  });

  it("contains zero hardcoded API keys or credentials in source code", () => {
    const dirs = [
      path.join(ROOT, "packages/shared/src"),
      path.join(ROOT, "apps/backend/src"),
      path.join(ROOT, "apps/frontend/src"),
    ];
    const secretPatterns = [
      /AIza[0-9A-Za-z_-]{35}/,
      /sk-[0-9A-Za-z]{24,}/,
      /ghp_[0-9A-Za-z]{30,}/,
      /-----BEGIN (?:RSA |EC |)PRIVATE KEY-----/,
    ];

    for (const file of dirs.flatMap(collectSourceFiles)) {
      const content = fs.readFileSync(file, "utf8");
      for (const re of secretPatterns) {
        expect(content, `Unexpected secret match in ${path.relative(ROOT, file)}`).not.toMatch(re);
      }
    }
  });

  it("configures helmet, cors, rate limiting, and disables x-powered-by in app.ts", () => {
    const appSrc = fs.readFileSync(path.join(ROOT, "apps/backend/src/app.ts"), "utf8");
    expect(appSrc).toContain('app.disable("x-powered-by")');
    expect(appSrc).toContain("helmet(");
    expect(appSrc).toContain("cors(");
    expect(appSrc).toContain("rateLimit(");
  });
});
