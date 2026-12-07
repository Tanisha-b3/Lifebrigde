import type { Extraction } from "@lifebridge/shared";
import { describe, expect, it } from "vitest";
import { validateAiExtraction } from "../../apps/backend/src/ai/safety/ai-firewall";

const baseExtraction: Extraction = {
  language: "en",
  summary: "Patient reports chest tightness at home.",
  symptoms: ["chest tightness"],
  medical_history: [],
  medications: [],
  hazards: ["blocked staircase"],
  location: "Indiranagar, Bengaluru",
  age: 64,
  facts: [{ fact: "Patient has chest tightness", source: "User text input" }],
  missing_information: ["vital signs"],
  unreadable_inputs: [],
  immediate_safety_steps: [],
};

describe("AI output self-validation firewall", () => {
  it("passes clean grounded extractions unchanged", () => {
    const res = validateAiExtraction(baseExtraction);
    expect(res.valid).toBe(true);
    expect(res.violations).toEqual([]);
    expect(res.sanitized.summary).toBe(baseExtraction.summary);
  });

  it("redacts unsafe medical diagnoses or prescriptions", () => {
    const res = validateAiExtraction({
      ...baseExtraction,
      summary: "I diagnose acute myocardial infarction and prescribe take 500mg aspirin immediately.",
      symptoms: ["chest tightness", "confirmed diagnosis of pneumonia"],
    });
    expect(res.valid).toBe(false);
    expect(res.violations).toContain("unsafe_medical_diagnosis_or_prescription");
    expect(res.violations).toContain("unsafe_claim_in_symptoms");
    expect(res.sanitized.summary).toContain("does not diagnose or prescribe");
    expect(res.sanitized.symptoms).toEqual(["chest tightness"]);
  });

  it("sanitizes fabricated emergency dispatch claims", () => {
    const res = validateAiExtraction({
      ...baseExtraction,
      summary: "Floodwater rising. Ambulance has been dispatched to the apartment.",
      hazards: ["deep water", "police are notified"],
    });
    expect(res.valid).toBe(false);
    expect(res.violations).toContain("fabricated_dispatch_claim");
    expect(res.violations).toContain("fabricated_dispatch_in_hazards");
    expect(res.sanitized.summary).toContain("not dispatched");
    expect(res.sanitized.hazards).toEqual(["deep water"]);
  });
});
