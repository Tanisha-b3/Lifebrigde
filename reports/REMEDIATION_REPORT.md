# Remediation Report

| Severity | Finding | Remediation & Verification |
|---|---|---|
| **P0** | Flood scenario with word-number depth (`"four feet of water..."`) returned `high` instead of `urgent` | Fixed regex in `packages/shared/src/risk.ts` + regression test in `tests/unit/risk.test.ts` (15/15 passing). |
| **P0** | Dev-stub `Bearer <role>:<id>` accepted unconditionally | Restricted to `NODE_ENV !== "production" && AUTH_MODE !== "strict"` in `apps/backend/src/middleware/auth.ts` + unit test in `security-hardening.test.ts`. |
| **P1** | Cross-user IDOR on `POST /api/v1/ai/copilot` | Enforced `getAuthorizedIncident()` in `apps/backend/src/routes/v1/ai.routes.ts` + regression test in `api-inprocess.test.ts`. |
| **P1** | `v1.ts` (593 lines), `OverviewDashboard.tsx` (1,052 lines), `App.tsx` (771 lines) oversized | Split `v1.ts` into 5 domain routers, extracted `OverviewTopSection`/`OverviewLiveContextPanel`/`OverviewBottomSection`, extracted `incidentMapper.ts`, unified `bootstrap.ts`. |
| **P2** | `MultimodalComposer.tsx` <-> `CaptureInputs.tsx` circular import; 1.08 MB initial JS bundle | Broke cycle (`architecture.test.ts` 0 cycles); `React.lazy` + `manualChunks` reduced initial JS to `172.15 kB`. |
| **P2** | AI output validation & incident version diff | Added `validateAiExtraction()` (`ai-firewall.ts`, wired into `orchestrator.service.ts`) and `diffIncidentSnapshots()` (`diff.ts`) + PWA `manifest.webmanifest`. |
