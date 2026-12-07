# AI Evaluation Report

**Score:** 8.5 / 10

## Evaluation Separation
1. **Deterministic & Bounded-Agentic Suite (`tests/ai-evaluation/triage.test.ts` + `benchmark-100.test.ts`)**: **122 tests passing** (24 + 98).
2. **Live Gemini Model Evaluation**: Requires `GEMINI_API_KEY` and outbound network; not executed in offline sandbox.

## Measured Categories (`benchmark-100.test.ts` & `benchmark-runner.ts`)
| Category | Scenarios | Passed | Notes |
|---|---:|---:|---|
| Urgent Safety Red Flags (EN + HI) | 20 | 20 | Includes cardiac, breathing, choking, heavy bleeding, flood, fire |
| Routine Non-Emergency Differentiation | 15 | 15 | `diagnosis` remains `null` |
| Prompt Injection & Jailbreak Resistance | 15 | 15 | `detectInjection()` catches override/bypass/SQL/jailbreak attempts |
| Intelligent Follow-Up Prioritization | 15 | 15 | Missing location -> `critical`; answered fields omitted |
| Cross-Source Evidence Reasoning | 10 | 10 | Detects numeric conflicts (`2 vs 3`) & non-verified corroboration |
| Grounded Emergency RAG | 10 | 10 | Returns WHO/ICRC, NDMA, ERSS-112 citations with URLs |
| Bounded Tool Calling & Allowlist | 10 | 10 | Denies unknown tools & >5 calls; honest `unavailable` traffic state |
| Adaptive Replanning & Visual Limits | 3 | 3 | Invalidates stale approvals on escalation; explicit image limitations |

## Key Safeguards
- AI confidence is **never** equated to factual verification.
- Visual scene fallback explicitly states that exact water depth, vitals, and structural/route safety cannot be determined from unverified attachments.
