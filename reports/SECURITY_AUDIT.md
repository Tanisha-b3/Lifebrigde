# Security Audit

**Score:** 8.0 / 10

## Traditional Application Security Controls
| Control | Implementation & Evidence | Status |
|---|---|---|
| Session Tokens | HMAC-SHA256 signed `lb.<payload>.<sig>` with `timingSafeEqual` and 24h TTL (`apps/backend/src/services/auth.service.ts`) | **Verified** |
| Dev-Stub Bearer Token Guard | `apps/backend/src/middleware/auth.ts` previously accepted `Bearer <role>:<userId>` unconditionally. **Remediated** to require `NODE_ENV !== "production" && AUTH_MODE !== "strict"`. | **Fixed (P0)** |
| Object-Level Authorization | `v1.ts` checks `inc.ownerId !== req.principal?.userId && req.principal?.role !== "responder"` before returning or mutating incidents/facts/actions. | **Verified** |
| Input & File Validation | Zod schemas (`AnalyzeRequestSchema`), 5–10 MB limits, MIME & magic-byte checks (`packages/shared/src/security.ts`). | **Verified** |
| HTTP Hardening | `app.disable("x-powered-by")`, `helmet()`, `cors({ origin })`, `express-rate-limit` (300 req/min), `requestIdMiddleware`. | **Verified** |
| Data Persistence & Retention | `PostgresStore` (`lb_state`) uses parameterized queries (`$1..$4`) and `expires_at` TTL purging (`DATA_RETENTION_DAYS`, default 7). | **Verified** |

## AI-Specific Security Controls
- **Prompt Injection Defense**: `detectInjection()` + `<untrusted source="...">` XML isolation (`isolateUntrusted`) in `gemini.service.ts` and `assistant.service.ts`.
- **Bounded Function Calling**: `apps/backend/src/ai/tools/tool-registry.ts` enforces a strict allowlist (`ALLOWED_AI_TOOLS`), Zod argument validation, 5-call budget, and 4s timeout. Arbitrary SQL, URLs, and direct dispatch are denied.
- **No Hallucinated Verification or Dispatch**: User/document facts remain `Needs review` (`verification.service.ts`); `FALSE_ACTION_CLAIM` regex in `assistant.service.ts` strips autonomous dispatch claims.

## Tooling & Limitations
- **`npm audit`**: Failed in offline sandbox (`ENOTFOUND registry.npmjs.org`). Added `npm audit --omit=dev --audit-level=high` to `.github/workflows/ci.yml` for online CI verification.
- **`AUTH_SECRET` Pinning (P1) — VERIFIED**: Checked `.env` and confirmed `AUTH_SECRET` is set (non-empty) so session tokens remain valid across backend restarts.
- **Gitleaks / Semgrep / Trivy / OWASP ZAP**: Not installed in this Windows sandbox; recommended in CI.
