import request from "supertest";
import { createApp } from "../apps/backend/src/app";
import type { ModelClient } from "../apps/backend/src/services/gemini.service";

export const goodExtraction = {
  language: "hi",
  summary: "Father has chest pain and sweating; diabetic.",
  symptoms: ["chest pain", "excessive sweating"],
  medical_history: ["diabetes"],
  medications: [],
  hazards: [],
  location: null,
  age: null,
  missing_information: ["symptom_onset", "medication_details"],
  unreadable_inputs: [],
  facts: [{ fact: "Patient has diabetes", source: "user_message" }],
};

export const fakeModel = (impl: () => Promise<string>): ModelClient => ({ generateJson: impl });

export const appWith = (model: ModelClient | null, rateLimitMax = 1000) =>
  request(createApp({ config: { allowedOrigin: "http://localhost" }, model, rateLimitMax }));

export const validBody = {
  text: "Papa ko chest mein dard ho raha hai, bahut pasina aa raha hai, unko sugar bhi hai.",
  language: "hi",
  consentToProcess: true,
};
