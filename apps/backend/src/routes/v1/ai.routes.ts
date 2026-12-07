import { Router } from "express";
import { runAiEvaluationBenchmark } from "../../ai/evaluation/benchmark-runner";
import { executeBoundedTool } from "../../ai/tools/tool-registry";
import { requireAuth } from "../../middleware/auth";
import { AssistantRequestSchema } from "../../services/assistant.service";
import { getGeminiUsageMetrics } from "../../services/gemini.service";
import { getAuthorizedIncident, type V1RouterDeps } from "./types";

export function buildAiRouter(deps: V1RouterDeps): Router {
  const r = Router();

  r.post("/assistant/chat", async (req, res, next) => {
    try {
      const body = AssistantRequestSchema.parse(req.body);
      let context: string | undefined;
      if (body.incidentId) {
        const inc = deps.repo.getIncident(body.incidentId);
        const owner = req.principal?.userId ?? "anonymous";
        if (inc && (inc.ownerId === owner || req.principal?.role === "responder")) {
          context = [
            `Priority: ${inc.priority}`,
            `Summary: ${inc.summary.slice(0, 400)}`,
            `Missing information: ${inc.missingInformation.join(", ") || "none"}`,
          ].join("\n");
        }
      }
      res.json(await deps.assistant.reply(body, context));
    } catch (e) {
      next(e);
    }
  });

  r.post("/ai/copilot", requireAuth, async (req, res, next) => {
    try {
      const parsed = AssistantRequestSchema.parse(req.body);
      const inc = parsed.incidentId
        ? getAuthorizedIncident(deps.repo, parsed.incidentId, req.principal)
        : undefined;
      const contextStr = inc
        ? `Incident ${inc.id} (${inc.priority}, ${inc.domain}, location: ${inc.location ?? "not specified"}). Summary: ${inc.summary}. Facts: ${inc.facts.map((f) => `${f.fact} [${f.verification_status}]`).join("; ")}. Missing: ${inc.missingInformation.join(", ") || "none"}.`
        : undefined;
      const toolResult = inc
        ? await executeBoundedTool("searchSafetyGuidance", { query: inc.summary, domain: inc.domain }, 0)
        : null;
      const reply = await deps.assistant.reply(parsed, contextStr);
      res.json({
        ...reply,
        toolTraces: toolResult ? [toolResult.trace] : [],
        citations: toolResult?.data ?? [],
      });
    } catch (e) {
      next(e);
    }
  });

  r.get("/ai/evaluation", requireAuth, async (_req, res, next) => {
    try {
      res.json(await runAiEvaluationBenchmark());
    } catch (e) {
      next(e);
    }
  });

  r.get("/ai/metrics", requireAuth, (req, res) => {
    const { items } = deps.repo.listIncidents({
      ownerId: req.principal?.userId,
      role: req.principal?.role,
      limit: 200,
    });
    const avgLatencyMs = items.length
      ? Math.round(items.reduce((s, i) => s + i.processingMs, 0) / items.length)
      : 0;
    const fallbackCount = items.filter((i) => i.aiStatus === "fallback").length;
    res.json({
      totalAnalyzed: items.length,
      avgLatencyMs,
      fallbackCount,
      liveModelSuccessRatePct: items.length ? Math.round(((items.length - fallbackCount) / items.length) * 100) : 100,
      tokenUsage: getGeminiUsageMetrics(),
    });
  });

  return r;
}
