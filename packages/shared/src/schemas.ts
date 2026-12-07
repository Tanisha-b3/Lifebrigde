import { z } from "zod";

export const DomainSchema = z.enum(["medical", "disaster"]);
export type Domain = z.infer<typeof DomainSchema>;

export const PrioritySchema = z.enum(["routine", "high", "urgent"]);
export type Priority = z.infer<typeof PrioritySchema>;

export const VerificationStatusSchema = z.enum([
  "user_reported",
  "document_reported",
  "official_source",
  "contradicted",
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

/** What the model is allowed to return. No diagnosis, no verification claims. */
export const ModelFactSchema = z.object({
  fact: z.string().min(1).max(300),
  source: z.string().min(1).max(100),
  key: z.string().max(60).optional(),
  value: z.string().max(100).optional(),
});

export const ExtractionSchema = z
  .object({
    language: z.string().max(20),
    summary: z.string().max(600),
    symptoms: z.array(z.string().max(100)).max(30),
    medical_history: z.array(z.string().max(100)).max(30),
    medications: z.array(z.string().max(100)).max(30),
    hazards: z.array(z.string().max(100)).max(30),
    location: z.string().max(200).nullable(),
    age: z.number().int().min(0).max(120).nullable(),
    missing_information: z.array(z.string().max(100)).max(20),
    unreadable_inputs: z.array(z.string().max(100)).max(10).default([]),
    immediate_safety_steps: z.array(z.string().max(180)).max(5).default([]),
    facts: z.array(ModelFactSchema).max(50),
  })
  .strict();
export type Extraction = z.infer<typeof ExtractionSchema>;

export const FactSchema = z.object({
  fact: z.string(),
  source: z.string(),
  verification_status: VerificationStatusSchema,
  independently_verified: z.boolean(),
  requires_review: z.boolean(),
});
export type Fact = z.infer<typeof FactSchema>;

export const ActionTypeSchema = z.enum([
  "emergency_call",
  "generate_handover",
  "share_location",
  "find_facility",
  "rescue_request",
]);
export type ActionType = z.infer<typeof ActionTypeSchema>;

export const ActionStatusSchema = z.enum([
  "recommended",
  "pending_approval",
  "prepared",
  "blocked",
]);

export const ActionSchema = z.object({
  id: z.string(),
  type: ActionTypeSchema,
  priority: z.number().int().min(1),
  reason: z.string(),
  sensitive: z.boolean(),
  status: ActionStatusSchema,
});
export type Action = z.infer<typeof ActionSchema>;

const AttachmentSchema = z.object({
  name: z.string().min(1).max(100),
  mimeType: z.string().max(60),
  dataBase64: z.string().max(7_000_000),
});
export type Attachment = z.infer<typeof AttachmentSchema>;

export const AnalyzeRequestSchema = z.object({
  text: z.string().trim().min(1, "Please describe the situation").max(5000),
  language: z.enum(["en", "hi"]).default("en"),
  domain: DomainSchema.optional(),
  location: z.string().trim().max(200).optional(),
  consentToProcess: z.literal(true, {
    errorMap: () => ({ message: "Consent to process this information is required" }),
  }),
  attachments: z.array(AttachmentSchema).max(3).default([]),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
