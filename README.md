# LifeBridge AI

**From human intent to verified, life-saving action.**

LifeBridge AI is an end-to-end multimodal emergency intelligence platform built with React 18, strict TypeScript, Tailwind CSS v4, Express, Zod, Neon Postgres, and `@google/genai` (`gemini-2.5-flash`). It converts unstructured real-world inputs (text, voice, images, PDFs, and live weather/news context) into deterministic safety guidance, verified evidence, and human-approved actions.

---

## Architecture

```
d:\Hackathon
├── api/
│   └── index.ts                 # Vercel Serverless entrypoint wrapping Express createApp()
├── apps/
│   ├── backend/src/             # Express API, AuthService (scrypt + HMAC-SHA256), Orchestrator,
│   │   ├── ai/                  # Bounded AI tools, RAG knowledge base, follow-ups, adaptive planning
│   │   ├── repositories/        # InMemoryIncidentRepository, PersistentIncidentRepository, PostgresStore
│   │   └── services/            # Gemini extraction, verification, action lifecycle, live-context cache
│   └── frontend/src/            # React 18 + Vite SPA (code-split views, EN/HI, WCAG 2.2 AA)
├── packages/
│   └── shared/src/              # Shared Zod schemas, deterministic risk engine, security validators
├── reports/                     # Audit reports & readiness.json
├── tests/
│   ├── unit/                    # Unit, security, architecture, performance, a11y & in-process API tests
│   ├── integration/             # Supertest HTTP integration suite (CI)
│   └── ai-evaluation/           # Deterministic & 100-scenario AI evaluation benchmark
└── vercel.json                  # Vercel build & SPA/API rewrite configuration
```

---

## Safety & Security Highlights

- **Deterministic-First Emergency Triage**: `assessRisk()` and `immediateGuidance()` execute synchronously in `< 1 ms` on-device and on the backend before Gemini is called.
- **No Hallucinated Verification or Dispatch**: User/document facts remain `Needs review` unless matched against official sources; sensitive actions require explicit human approval (`Awaiting approval` -> `Approved` -> `Executed`).
- **Prompt Injection & File Security**: `detectInjection()` + `<untrusted>` XML isolation, allowlisted bounded AI tools (`tool-registry.ts`), 5–10 MB upload limits, and magic-byte signature validation.
- **Authentication & Persistence**: `scrypt` password hashing, HMAC-SHA256 session tokens (`AUTH_SECRET`), `NODE_ENV`/`AUTH_MODE=strict` dev-stub restrictions, and Neon Postgres persistence (`lb_state`).

---

## Local Development Setup

### User and responder workflow

Choose **User** or **Responder** when creating an account. Existing citizen accounts become users.

1. Sign in as a user and create an incident. Users can see their own incidents and responder updates.
2. Sign in with a separate responder account. The responder queue lists incidents awaiting review.
3. Open an incident and send a response, then select **Approve incident**. Replies and approval details are visible to the reporting user and refresh automatically.

Only responders can approve incidents or manage action approvals/execution. Incident approval records a review; it does not dispatch services or automatically execute actions. Offline fallback reports are marked **Not submitted** and must be submitted when connected.

The API requires an authenticated user for `POST /api/v1/incidents` (including the legacy analysis endpoint). Responders use `POST /api/v1/incidents/:id/responses` with `{ "message": "..." }`, followed by `POST /api/v1/incidents/:id/approve`. Responses and approval metadata use the existing incident persistence; configure `DATABASE_URL` to retain them across server restarts. Without it, data remains in memory.

### 1. Prerequisites
- **Node.js 22+** and **npm 10+**
- Optional for live AI & persistence: a **Gemini API key** (`GEMINI_API_KEY`) and a **Neon Postgres** connection string (`DATABASE_URL`).

### 2. Install & Configure Environment
```bash
npm install
cp .env.example .env
```

Edit `.env` at the repository root:
```env
PORT=8787
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
AUTH_MODE=strict
ALLOWED_ORIGIN=http://localhost:5173
AUTH_SECRET=replace_with_a_long_random_secret_string

# Optional Neon Postgres persistence (falls back to in-memory if unset)
DATABASE_URL=postgresql://user:password@ep-example.neon.tech/neondb?sslmode=require
DATA_RETENTION_DAYS=7
```

### 3. Run Backend & Frontend
Open two terminals at the repo root:
```bash
# Terminal 1 — Backend API (:8787)
npm run dev:backend

# Terminal 2 — Frontend Vite Dev Server (:5173, proxies /api -> :8787)
npm run dev:frontend
```

---

## Testing & Quality Verification

```bash
# ESLint
npm run lint

# Strict TypeScript check (strict, noUncheckedIndexedAccess, noUnusedLocals, noUnusedParameters)
npm run typecheck

# Unit + AI evaluation + architecture + security + performance + a11y + in-process API tests
npx vitest run tests/unit tests/ai-evaluation

# Full test suite (includes Supertest socket integration tests in CI/non-sandboxed shells)
npm test

# Production frontend build (code-split chunks)
npm run build
```

---

## Deploying to Vercel

This repository is pre-configured for **Vercel** via [`vercel.json`](./vercel.json) and [`api/index.ts`](./api/index.ts):
- Frontend (`apps/frontend/dist`) is built by `npm run build` and served as static assets.
- All `/api/*` and `/health` requests are routed to the Express serverless handler in `api/index.ts`.

### Option A — Deploy via Vercel Dashboard (Recommended)
1. Push this repository to GitHub / GitLab / Bitbucket.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep the default **Root Directory** (`.`) — `vercel.json` automatically sets:
   - **Build Command**: `npm run build`
   - **Output Directory**: `apps/frontend/dist`
4. Add the following **Environment Variables** in Vercel Project Settings:
   - `GEMINI_API_KEY` — Your Google Gemini API key
   - `GEMINI_MODEL` — `gemini-2.5-flash`
   - `AUTH_SECRET` — A long random secret (e.g. `openssl rand -hex 32`)
   - `AUTH_MODE` — `strict`
   - `ALLOWED_ORIGIN` — Your Vercel production URL (e.g. `https://your-app.vercel.app`)
   - `DATABASE_URL` — Your Neon Postgres connection string (`?sslmode=require`)
   - `DATA_RETENTION_DAYS` — `7`
5. Click **Deploy**.

### Option B — Deploy via Vercel CLI
```bash
# 1. Authenticate (one-time)
npx vercel login

# 2. Link project & set environment variables
npx vercel link
npx vercel env add GEMINI_API_KEY production
npx vercel env add AUTH_SECRET production
npx vercel env add AUTH_MODE production
npx vercel env add DATABASE_URL production
npx vercel env add ALLOWED_ORIGIN production

# 3. Deploy to production
npx vercel --prod
```

### Post-Deployment Smoke Check
1. Visit `https://your-app.vercel.app/health` and confirm `{ "status": "ok" }`.
2. Open `https://your-app.vercel.app`, create an account, and submit an incident or test **Simple Emergency Mode** without signing in.
3. Confirm incidents persist across page reloads (backed by Neon Postgres).
