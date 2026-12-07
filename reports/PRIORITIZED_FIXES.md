# Prioritized Fixes & Remediation Log

## P0 — Critical Security or Emergency Safety
1. **Flood Escalation on Word-Number Depth (`packages/shared/src/risk.ts`) — FIXED**
   - `"four feet of water, three elderly residents and one infant stranded without electricity"` previously missed `water_level_reported` and returned `HIGH` instead of `URGENT`. Fixed regex + added regression test in `tests/unit/risk.test.ts`.
2. **Dev-Stub Bearer Token Restriction (`apps/backend/src/middleware/auth.ts`) — FIXED**
   - Restricted `Bearer <role>:<userId>` fallback to `NODE_ENV !== "production" && AUTH_MODE !== "strict"`.

## P1 — Core Functionality, Authorization & Reliability
3. **Neon Postgres User Persistence (`postgres.store.ts`, `persistent.repository.ts`, `auth.service.ts`, `v1.ts`) — FIXED**
   - Persisted user accounts (`kind = "user"`) and added immediate `flush()` on writes so users keep the same `ownerId` and saved incidents across restarts.
4. **Pin `AUTH_SECRET` in `.env` — VERIFIED SET**
   - Verified `AUTH_SECRET` is non-empty in `.env` so browser session tokens survive backend restarts.
5. **Road-Accident vs. Flood Guidance Mismatch (`signals.ts`) — FIXED**
   - Road accidents under `disaster` domain now show road-safety metrics and guidance instead of floodwater instructions.

## P2 — Performance, Accessibility & CI
6. **Code-Splitting (`apps/frontend/vite.config.ts`, `apps/frontend/src/App.tsx`) — FIXED**
   - Added `React.lazy` + `Suspense` for `ActionCenterView`, `AnalyticsAndHistoryView`, `DisasterResponseView`, `IncidentResultsPage`, `LiveMedicalIntelligenceView`, `SettingsAndHealthView`, `SimplifiedEmergencyMode`, and `VerificationCenter`, plus `manualChunks` (`vendor-charts`, `vendor-icons`, `vendor-query`, `vendor`).
   - Initial `index` JS chunk dropped from `1,080.29 kB` to `170.97 kB` (gzip `45.77 kB`) with zero Vite chunk warnings.
7. **CI Quality Gates (`.github/workflows/ci.yml`) — UPDATED**
   - Added `npm run eval` and `npm audit --omit=dev --audit-level=high` to CI.
8. **Automated `axe-core` & Coverage (`@vitest/coverage-v8`) — OPEN (Requires Online Install)**
   - Offline sandbox cannot install `@axe-core/playwright`, `@playwright/test`, or `@vitest/coverage-v8` from npm.

## P3 — Polish & Optional Enhancements
9. **Dead-Code / Cycle Checks (`knip`, `madge`) — OPEN (Requires Online Install)** — Add as optional dev scripts when online.
10. **Gemini `usageMetadata` Token Tracking (`gemini.service.ts`, `v1.ts`) — FIXED**
   - Added `recordGeminiUsage()` and `getGeminiUsageMetrics()` in `apps/backend/src/services/gemini.service.ts`, exposed `tokenUsage` in `GET /api/v1/ai/metrics`, and added unit tests in `tests/unit/gemini-metrics.test.ts`.
