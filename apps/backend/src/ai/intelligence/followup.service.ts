import { z } from "zod";
import type { Domain } from "@lifebridge/shared";

export const FollowUpQuestionSchema = z.object({
  id: z.string(),
  question: z.string().min(5).max(240),
  reason: z.string().min(5).max(240),
  priority: z.enum(["critical", "high", "normal"]),
  targetField: z.string().min(1).max(60),
  answerType: z.enum(["text", "number", "boolean", "location"]),
  supportingFactIds: z.array(z.string()),
});

export type FollowUpQuestion = z.infer<typeof FollowUpQuestionSchema>;

export interface FollowUpInput {
  domain: Domain;
  text: string;
  location?: string;
  missingInformation: string[];
  factIds: string[];
  answeredFields?: string[];
}

/**
 * Generates prioritized, non-repetitive clarification questions based on incident domain,
 * location completeness, and missing rescue/medical details.
 */
export function generateFollowUpQuestions(input: FollowUpInput): FollowUpQuestion[] {
  const answered = new Set((input.answeredFields ?? []).map((f) => f.toLowerCase()));
  const missing = new Set(input.missingInformation.map((m) => m.toLowerCase()));
  const textLower = input.text.toLowerCase();
  const candidates: FollowUpQuestion[] = [];

  const noLocation =
    !input.location ||
    input.location.trim().length < 3 ||
    /not specified/i.test(input.location);

  if (noLocation && !answered.has("location")) {
    candidates.push({
      id: "fq-location",
      question: "What is the exact building address, landmark, or floor?",
      reason: "Needed to communicate the precise rescue or ambulance location.",
      priority: "critical",
      targetField: "location",
      answerType: "location",
      supportingFactIds: input.factIds.slice(0, 1),
    });
  }

  if (input.domain === "disaster") {
    if ((missing.has("water_trend") || /water|flood|बाढ़/i.test(textLower)) && !answered.has("water_rising")) {
      candidates.push({
        id: "fq-water-rising",
        question: "Is the water level still rising or has it stabilized?",
        reason: "Helps communicate the changing hazard to rescue teams.",
        priority: "high",
        targetField: "water_rising",
        answerType: "boolean",
        supportingFactIds: input.factIds.slice(0, 2),
      });
    }
    if (!answered.has("urgent_medical_need")) {
      candidates.push({
        id: "fq-medical-need",
        question: "Does anyone stranded require urgent medical attention?",
        reason: "Helps responders prioritize medical equipment alongside evacuation.",
        priority: "high",
        targetField: "urgent_medical_need",
        answerType: "boolean",
        supportingFactIds: input.factIds.slice(0, 2),
      });
    }
    if (!answered.has("signaling_spot")) {
      candidates.push({
        id: "fq-signal-spot",
        question: "Is there a safe terrace, balcony, or window visible to rescuers?",
        reason: "Provides a safe visual pickup reference for responders.",
        priority: "normal",
        targetField: "signaling_spot",
        answerType: "text",
        supportingFactIds: [],
      });
    }
  } else {
    if ((missing.has("age") || !/\b\d{1,3}\s*(yr|year|old|साल)/i.test(textLower)) && !answered.has("age")) {
      candidates.push({
        id: "fq-patient-age",
        question: "What is the patient's approximate age?",
        reason: "Age helps ambulance and triage teams prepare appropriate care.",
        priority: "high",
        targetField: "age",
        answerType: "number",
        supportingFactIds: input.factIds.slice(0, 1),
      });
    }
    if ((missing.has("allergies") || !/allerg/i.test(textLower)) && !answered.has("allergies")) {
      candidates.push({
        id: "fq-allergies",
        question: "Does the patient have any known medication allergies?",
        reason: "Critical safety context for emergency clinicians upon handover.",
        priority: "high",
        targetField: "allergies",
        answerType: "text",
        supportingFactIds: input.factIds.slice(0, 2),
      });
    }
    if ((missing.has("medications") || !/mg|metformin|insulin|tablet|medicine/i.test(textLower)) && !answered.has("medications")) {
      candidates.push({
        id: "fq-medications",
        question: "Is the patient currently taking any regular medications?",
        reason: "Helps clinicians avoid drug interactions during emergency care.",
        priority: "normal",
        targetField: "medications",
        answerType: "text",
        supportingFactIds: input.factIds.slice(0, 2),
      });
    }
  }

  return candidates.slice(0, 4);
}
