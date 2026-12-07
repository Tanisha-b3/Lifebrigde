export const openApiSpec = {
  openapi: "3.0.3",
  info: { title: "LifeBridge AI API", version: "0.1.0" },
  paths: {
    "/api/incidents/analyze": {
      post: {
        summary: "Analyse an unstructured incident report",
        description:
          "Runs deterministic triage, Gemini extraction, evidence verification and action planning. Requires explicit consent.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/AnalyzeRequest" } } },
        },
        responses: {
          "200": { description: "Structured, evidence-tracked incident analysis" },
          "400": { description: "Invalid request or file" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/api/incidents/{incidentId}/actions/{actionId}/approve": {
      post: {
        summary: "Approve a sensitive action (human authorisation)",
        security: [{ bearer: [] }],
        parameters: [
          { name: "incidentId", in: "path", required: true, schema: { type: "string" } },
          { name: "actionId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "200": { description: "Action prepared (idempotent; duplicate flag set on repeats)" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Not permitted" },
        },
      },
    },
  },
  components: {
    securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
    schemas: {
      AnalyzeRequest: {
        type: "object",
        required: ["text", "consentToProcess"],
        properties: {
          text: { type: "string", maxLength: 5000 },
          language: { type: "string", enum: ["en", "hi"] },
          domain: { type: "string", enum: ["medical", "disaster"] },
          location: { type: "string" },
          consentToProcess: { type: "boolean", enum: [true] },
          attachments: { type: "array", maxItems: 3, items: { type: "object" } },
        },
      },
    },
  },
} as const;
