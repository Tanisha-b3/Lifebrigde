import { GoogleGenAI } from "@google/genai";
import {
  ExtractionSchema,
  isolateUntrusted,
  type Attachment,
  type Domain,
  type Extraction,
} from "@lifebridge/shared";
import { EXTRACTION_SYSTEM_PROMPT } from "../prompts/extraction.v1";

export interface GeminiTokenUsage {
  calls: number;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  avgTokensPerCall: number;
  lastUpdatedAt: string | null;
}

const usageTotals: GeminiTokenUsage = {
  calls: 0,
  promptTokens: 0,
  outputTokens: 0,
  totalTokens: 0,
  avgTokensPerCall: 0,
  lastUpdatedAt: null,
};

export function getGeminiUsageMetrics(): GeminiTokenUsage {
  return { ...usageTotals };
}

export function recordGeminiUsage(meta?: {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}): void {
  if (!meta) return;
  const prompt = Number(meta.promptTokenCount ?? 0);
  const output = Number(meta.candidatesTokenCount ?? 0);
  const total = Number(meta.totalTokenCount ?? prompt + output);
  usageTotals.calls += 1;
  usageTotals.promptTokens += Number.isFinite(prompt) ? prompt : 0;
  usageTotals.outputTokens += Number.isFinite(output) ? output : 0;
  usageTotals.totalTokens += Number.isFinite(total) ? total : 0;
  usageTotals.avgTokensPerCall = usageTotals.calls ? Math.round(usageTotals.totalTokens / usageTotals.calls) : 0;
  usageTotals.lastUpdatedAt = new Date().toISOString();
}

/** Minimal seam so the model can be faked in tests and swapped later. */
export interface ModelClient {
  generateJson(args: {
    system: string;
    userText: string;
    attachments: Attachment[];
    signal: AbortSignal;
  }): Promise<string>;
}

export function createGeminiClient(apiKey: string, model: string): ModelClient {
  const ai = new GoogleGenAI({ apiKey });
  return {
    async generateJson({ system, userText, attachments, signal }) {
      const parts = [
        { text: userText },
        ...attachments.map((a) => ({ inlineData: { mimeType: a.mimeType, data: a.dataBase64 } })),
      ];
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          temperature: 0,
          abortSignal: signal,
          // No tools are registered: the model cannot call external systems.
        },
      });
      recordGeminiUsage(res.usageMetadata);
      return res.text ?? "";
    },
  };
}

export class ExtractionError extends Error {}

const TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 2;

export async function extractIncident(
  client: ModelClient,
  input: { text: string; domainHint: string; domain: Domain; attachments: Attachment[]; location?: string },
): Promise<Extraction> {
  const system = EXTRACTION_SYSTEM_PROMPT.replace("{{DOMAIN_HINT}}", input.domainHint);
  const userText = [
    isolateUntrusted("user_message", input.text),
    input.location ? isolateUntrusted("user_location", input.location) : "",
    ...input.attachments.map((a) => `Attached file (source name "${a.name}") follows as binary part.`),
  ]
    .filter(Boolean)
    .join("\n\n");

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const raw = await client.generateJson({
        system,
        userText,
        attachments: input.attachments,
        signal: controller.signal,
      });
      const parsed = ExtractionSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) throw new ExtractionError("Model output failed schema validation");
      return parsed.data;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new ExtractionError(
    lastError instanceof Error ? lastError.message : "Extraction failed",
  );
}
