import { z } from "zod";
import type { Attachment } from "@lifebridge/shared";
import type { ModelClient } from "../../services/gemini.service";

export const SceneObservationSchema = z.object({
  fact: z.string().min(3).max(240),
  sourceId: z.string().min(1).max(64),
  status: z.literal("needs_review"),
});

export const SceneAnalysisResultSchema = z.object({
  modality: z.enum(["image", "document"]),
  observations: z.array(SceneObservationSchema).max(10),
  potentialHazards: z.array(z.string()).max(6),
  limitations: z.array(z.string()).min(1).max(6),
  source: z.enum(["gemini", "deterministic_fallback"]),
});

export type SceneAnalysisResult = z.infer<typeof SceneAnalysisResultSchema>;

const SCENE_PROMPT = `Analyze the attached emergency image or document conservatively.
Return strict JSON matching:
{
  "modality": "image" | "document",
  "observations": [{ "fact": string, "sourceId": string, "status": "needs_review" }],
  "potentialHazards": [string],
  "limitations": [string]
}
Rules:
- Never estimate exact water depth in feet/meters from a photo.
- Never diagnose medical injuries or prescribe medications.
- Never guarantee structural or route safety.
- Always list at least 2 explicit limitations.`;

export async function analyzeVisualEvidence(
  client: ModelClient | null,
  attachment: Attachment,
): Promise<SceneAnalysisResult> {
  const isImage = attachment.mimeType.startsWith("image/");
  const modality: "image" | "document" = isImage ? "image" : "document";

  if (client) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const raw = await client.generateJson({
        system: SCENE_PROMPT,
        userText: `Attached ${modality} file "${attachment.name}" (sourceId: "${attachment.name}").`,
        attachments: [attachment],
        signal: controller.signal,
      });
      const parsed = SceneAnalysisResultSchema.omit({ source: true }).safeParse(JSON.parse(raw));
      if (parsed.success) {
        return { ...parsed.data, source: "gemini" };
      }
    } catch {
      /* fall back safely below */
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    modality,
    observations: [
      {
        fact: `${isImage ? "Image" : "Document"} "${attachment.name}" attached by reporter for human inspection.`,
        sourceId: attachment.name,
        status: "needs_review",
      },
    ],
    potentialHazards: isImage
      ? ["Visual scene requires human verification before responder dispatch"]
      : ["Documented medical/incident details require clinician or responder confirmation"],
    limitations: [
      "Exact measurements (water depth, vitals, or structural stability) cannot be determined from unverified attachments.",
      "Capture time and authenticity are unconfirmed.",
    ],
    source: "deterministic_fallback",
  };
}
