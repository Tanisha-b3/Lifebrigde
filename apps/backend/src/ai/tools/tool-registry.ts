import { z } from "zod";
import { retrieveGroundedGuidance } from "../rag/knowledge-base";
import { LiveContextService } from "../../services/live-context.service";

export const ALLOWED_AI_TOOLS = [
  "getWeather",
  "getOfficialAlerts",
  "getTrafficConditions",
  "searchSafetyGuidance",
  "getMissingInformation",
  "prepareHandover",
] as const;

export type AllowedToolName = (typeof ALLOWED_AI_TOOLS)[number];

export interface ToolCallTrace {
  tool: AllowedToolName;
  status: "ok" | "unavailable" | "denied" | "timeout";
  durationMs: number;
  summary: string;
}

const ToolArgsSchemas: Record<AllowedToolName, z.ZodTypeAny> = {
  getWeather: z.object({ place: z.string().min(1).max(120) }).strict(),
  getOfficialAlerts: z.object({ place: z.string().min(1).max(120) }).strict(),
  getTrafficConditions: z.object({ place: z.string().min(1).max(120) }).strict(),
  searchSafetyGuidance: z
    .object({
      query: z.string().min(1).max(400),
      domain: z.enum(["medical", "disaster", "general"]).optional(),
    })
    .strict(),
  getMissingInformation: z.object({ missingFields: z.array(z.string()).max(10) }).strict(),
  prepareHandover: z.object({ incidentId: z.string().min(1).max(40) }).strict(),
};

const MAX_TOOL_CALLS = 5;
const TOOL_TIMEOUT_MS = 4000;

/**
 * Bounded, allowlisted, Zod-validated AI tool executor.
 * Never executes arbitrary network requests, SQL, or emergency dispatch.
 */
export async function executeBoundedTool(
  toolName: string,
  rawArgs: unknown,
  callCount: number,
): Promise<{ trace: ToolCallTrace; data: unknown }> {
  const started = Date.now();
  if (callCount >= MAX_TOOL_CALLS) {
    return {
      trace: {
        tool: "searchSafetyGuidance",
        status: "denied",
        durationMs: 0,
        summary: `Tool call budget exceeded (max ${MAX_TOOL_CALLS} calls per turn).`,
      },
      data: null,
    };
  }

  if (!(ALLOWED_AI_TOOLS as readonly string[]).includes(toolName)) {
    return {
      trace: {
        tool: "searchSafetyGuidance",
        status: "denied",
        durationMs: 0,
        summary: `Tool "${toolName}" is not in the allowlist.`,
      },
      data: null,
    };
  }

  const name = toolName as AllowedToolName;
  const parsed = ToolArgsSchemas[name].safeParse(rawArgs);
  if (!parsed.success) {
    return {
      trace: {
        tool: name,
        status: "denied",
        durationMs: Date.now() - started,
        summary: "Tool arguments failed schema validation.",
      },
      data: null,
    };
  }

  try {
    const result = await Promise.race([
      runToolImpl(name, parsed.data),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), TOOL_TIMEOUT_MS)),
    ]);
    return {
      trace: {
        tool: name,
        status: result.status,
        durationMs: Date.now() - started,
        summary: result.summary,
      },
      data: result.data,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.message === "timeout";
    return {
      trace: {
        tool: name,
        status: isTimeout ? "timeout" : "unavailable",
        durationMs: Date.now() - started,
        summary: isTimeout ? "Tool timed out." : "Tool unavailable.",
      },
      data: null,
    };
  }
}

async function runToolImpl(
  name: AllowedToolName,
  args: Record<string, unknown>,
): Promise<{ status: "ok" | "unavailable"; summary: string; data: unknown }> {
  if (name === "getWeather" || name === "getOfficialAlerts" || name === "getTrafficConditions") {
    if (name === "getTrafficConditions") {
      return {
        status: "unavailable",
        summary: "Traffic provider key is not connected.",
        data: { status: "unavailable", reason: "No traffic provider key configured." },
      };
    }
    const ctx = await new LiveContextService().get({ place: String(args.place) });
    const targetType = name === "getWeather" ? "weather" : "alert";
    const items = ctx.items.filter((i) => i.type === targetType);
    return {
      status: items.some((i) => i.status === "live") ? "ok" : "unavailable",
      summary: items[0]?.detail ?? `No ${targetType} items returned for ${ctx.place.name}.`,
      data: { place: ctx.place, items },
    };
  }

  if (name === "searchSafetyGuidance") {
    const citations = retrieveGroundedGuidance(
      String(args.query),
      args.domain as "medical" | "disaster" | "general" | undefined,
    );
    return {
      status: "ok",
      summary: `Retrieved ${citations.length} grounded safety citation(s).`,
      data: citations,
    };
  }

  if (name === "getMissingInformation") {
    const fields = args.missingFields as string[];
    return {
      status: "ok",
      summary: `${fields.length} missing field(s) identified.`,
      data: { missingFields: fields },
    };
  }

  return {
    status: "ok",
    summary: `Prepared handover reference for ${String(args.incidentId)} (awaiting human approval).`,
    data: { incidentId: String(args.incidentId), requiresApproval: true },
  };
}
