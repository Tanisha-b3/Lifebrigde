# STRIDE Threat Model

| STRIDE Category | Threat | Control Implemented & Verified |
|---|---|---|
| **Spoofing** | Forged session token or dev-stub token abuse in production | HMAC-SHA256 `lb.<payload>.<sig>` verified with `timingSafeEqual` (`auth.service.ts`); dev-stub `Bearer <role>:<id>` blocked when `NODE_ENV=production` or `AUTH_MODE=strict` (`auth.ts`, `security-hardening.test.ts`). |
| **Tampering** | Malicious file upload (spoofed MIME), action replay, or parameter tampering | Magic-byte signature & size checks (`packages/shared/src/security.ts`); `Idempotency-Key` + `expectedVersion` optimistic concurrency (`action-lifecycle.service.ts`). |
| **Repudiation** | Unattributed action approvals or deletions | Append-only per-action `auditTrail` and repository audit log recording `actor`, `event`, `detail`, and ISO timestamp (`v1/incidents.routes.ts`, `action-lifecycle.service.ts`). |
| **Information Disclosure** | Cross-user incident or AI context leakage | `getAuthorizedIncident()` enforced across `/incidents/:id*` and `/ai/copilot`; `assistant/chat` checks `ownerId` / `responder` role (`api-inprocess.test.ts`). |
| **Denial of Service** | Oversized payloads, slow external providers, unbounded AI loops | `20mb` JSON cap, `express-rate-limit` (300 req/min), `8s` Gemini/context timeouts, `4s` tool timeout, max `5` tool calls (`tool-registry.ts`). |
| **Elevation of Privilege** | Citizen approving responder-only action or Gemini invoking arbitrary tools | Role checks in `ActionLifecycleService` (`api-inprocess.test.ts`); `ALLOWED_AI_TOOLS` strict allowlist + `validateAiExtraction()` safety firewall (`ai-firewall.ts`). |
