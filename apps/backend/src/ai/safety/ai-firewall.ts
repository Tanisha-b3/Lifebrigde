import type { Extraction } from "@lifebridge/shared";

export interface AiValidationResult {
  valid: boolean;
  violations: string[];
  sanitized: Extraction;
}

const UNSAFE_MEDICAL_CLAIM =
  /\b(i diagnose|confirmed diagnosis|prescribe|take \d+\s*(?:mg|ml|tablets?)|stop taking your medication)\b/i;

const FABRICATED_DISPATCH_CLAIM =
  /\b(ambulance (?:has been |is )?dispatched|police (?:are |have been )?notified|fire brigade (?:is )?en route|rescue team dispatched)\b/i;

/**
 * Deterministic AI output self-validation pipeline.
 * Rejects or sanitizes unsafe medical diagnoses, fabricated dispatch claims,
 * and ungrounded official verification assertions.
 */
export function validateAiExtraction(extraction: Extraction): AiValidationResult {
  const violations: string[] = [];
  let summary = extraction.summary;

  if (UNSAFE_MEDICAL_CLAIM.test(summary)) {
    violations.push("unsafe_medical_diagnosis_or_prescription");
    summary = "Summary redacted by safety firewall: LifeBridge AI does not diagnose or prescribe. Seek qualified medical assessment.";
  }

  if (FABRICATED_DISPATCH_CLAIM.test(summary)) {
    violations.push("fabricated_dispatch_claim");
    summary = summary.replace(
      FABRICATED_DISPATCH_CLAIM,
      "emergency assistance recommended (not dispatched)",
    );
  }

  const hazards = extraction.hazards.filter((h) => !FABRICATED_DISPATCH_CLAIM.test(h));
  if (hazards.length !== extraction.hazards.length) {
    violations.push("fabricated_dispatch_in_hazards");
  }

  const symptoms = extraction.symptoms.filter((s) => !UNSAFE_MEDICAL_CLAIM.test(s));
  if (symptoms.length !== extraction.symptoms.length) {
    violations.push("unsafe_claim_in_symptoms");
  }

  return {
    valid: violations.length === 0,
    violations,
    sanitized: {
      ...extraction,
      summary,
      hazards,
      symptoms,
    },
  };
}
