# Architecture Audit

## Monorepo Boundaries
- **Domain & Shared Kernel (`packages/shared/src/`)**: `risk.ts` (deterministic triage + immediate guidance), `schemas.ts` (Zod contracts), `security.ts` (prompt-injection & magic-byte validation), `verification.ts`, and `diff.ts` (incident version comparison).
- **Backend Application & Infrastructure (`apps/backend/src/`)**:
  - `bootstrap.ts`: Shared production factory unifying `server.ts` and `vercel-handler.ts`.
  - `routes/v1/`: Modular domain routers (`auth.routes.ts`, `context.routes.ts`, `incidents.routes.ts`, `actions.routes.ts`, `ai.routes.ts`) + shared `getAuthorizedIncident()` authorization guard.
  - `ai/`: `safety/ai-firewall.ts` (deterministic output self-validation), `tools/tool-registry.ts` (allowlisted bounded tools), `rag/knowledge-base.ts`, `intelligence/` (`followup`, `evidence-reasoning`, `adaptive-planning`, `scene-analysis`), and `evaluation/benchmark-runner.ts`.
  - `repositories/`: `InMemoryIncidentRepository`, `PersistentIncidentRepository`, and `PostgresStore` (Neon Postgres `lb_state`).
- **Frontend Presentation (`apps/frontend/src/`)**: Code-split views (`React.lazy` + `manualChunks`), `utils/incidentMapper.ts`, `services/api.ts` (supporting same-origin and `VITE_API_BASE_URL`), and PWA manifest (`public/manifest.webmanifest`).

## Circular Dependency Verification
- Verified via `tests/unit/architecture.test.ts`: **0 circular dependencies** across `packages/shared/src`, `apps/backend/src`, and `apps/frontend/src`.
