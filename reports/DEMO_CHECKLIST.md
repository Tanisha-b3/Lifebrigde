# Hackathon Demo Checklist

## Pre-Demo Environment Checks
- [ ] Verify `.env` has `GEMINI_API_KEY`, `DATABASE_URL` (Neon Postgres), and a pinned `AUTH_SECRET`.
- [ ] Start backend (`npm run dev:backend`) and confirm log: `Neon persistence enabled (... records loaded)`.
- [ ] Start frontend (`npm run dev:frontend`) and confirm `System Online` indicator is green.
- [ ] Confirm `npm run lint`, `npm run typecheck`, and `npx vitest run tests/unit tests/ai-evaluation` pass (184/184).

## 3-Minute Flagship Demo Script
1. **Landing Page**: Show midnight-navy Ocean Intelligence hero, ECG waveform, and click **Experience Live Demo** (or **Sign In**).
2. **Overview Dashboard**: Click **Flood Rescue** quick scenario (or dictate in Hindi), grant explicit privacy consent, and click **Analyze & Generate Action Plan**.
3. **Deterministic + Gemini Results**:
   - Point out **URGENT** escalation + immediate safety guidance (runs deterministically before AI).
   - Click a fact in **Extracted Facts** to demonstrate live **Evidence ↔ Fact ↔ Action** traceability.
   - Answer a prioritized **AI Follow-Up Question** in the center column.
   - Open **LifeBridge Copilot** (bottom-right) and ask `"Why does the rescue request need approval?"` to show grounded citations.
4. **Human Approval Gate**: Approve an action in **Response Action Center** / **Action Center** and show that LifeBridge never auto-dispatches.
5. **Live & Medical Intelligence**: Switch to **Live Intelligence** (Open-Meteo live weather + honest Traffic/Maps unavailable states) and **Medical Intelligence** (`Handover` tab with external sharing review gate).
