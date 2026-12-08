import type { Action, Domain, Extraction, Fact, Priority, VerificationStatus } from "@lifebridge/shared";

export type NavSection =
  | "overview"
  | "new-incident"
  | "live-intelligence"
  | "medical"
  | "disaster"
  | "road-safety"
  | "action-center"
  | "history"
  | "verification"
  | "analytics"
  | "settings";

export type ThemeMode = "light" | "dark" | "high-contrast";

export type EvidenceKind = "text" | "audio" | "image" | "document" | "weather" | "traffic" | "news";

export interface EvidenceItem {
  id: string;
  kind: EvidenceKind;
  title: string;
  content?: string;
  mimeType?: string;
  previewUrl?: string;
  sizeBytes?: number;
  timestamp: string;
  /** ISO time the backend recorded for this evidence, when known. */
  createdAt?: string;
  transcript?: string;
  sourceLabel: string;
  dataStatus: "live" | "cached" | "unavailable" | "demo";
}

export type DetailedVerificationStatus =
  | "Verified"
  | "Partially verified"
  | "User reported"
  | "Document reported"
  | "Conflicting"
  | "Unverified"
  | "Needs human review";

export type ActionExecutionStatus =
  | "recommended"
  | "pending_approval"
  | "approved"
  | "executing"
  | "prepared"
  | "completed"
  | "failed"
  | "unavailable";

export interface ActionAuditEntry {
  timestamp: string;
  actor: string;
  event: string;
  detail: string;
}

export interface IncidentAction extends Omit<Action, "status"> {
  title: string;
  responsible: string;
  supportingEvidence: string[];
  status: ActionExecutionStatus;
  requiresConfirmationDialog?: {
    whatWillHappen: string;
    infoShared: string[];
    recipient: string;
    whyApprovalRequired: string;
  };
  auditTrail: ActionAuditEntry[];
}

export interface ContradictionPair {
  id: string;
  key: string;
  claimA: { value: string; source: string; timestamp: string; authority: string };
  claimB: { value: string; source: string; timestamp: string; authority: string };
  resolutionStatus: "unresolved" | "resolved_by_user";
  resolvedNote?: string;
}

export interface TimelineEntry {
  time: string;
  event: string;
  source: string;
  verified: boolean;
}

export interface IncidentRecord {
  id: string;
  reviewStatus?: "pending" | "responded" | "approved";
  responses?: { id: string; responderId: string; message: string; createdAt: string }[];
  approvedBy?: string;
  approvedAt?: string;
  isLocalOnly?: boolean;
  title: string;
  category: Domain | "road_safety" | "fire" | "public_safety";
  priority: Priority;
  verificationSummary: DetailedVerificationStatus;
  actionStatusSummary: "Needs attention" | "Awaiting approval" | "In progress" | "Completed";
  createdAt: string;
  location: string;
  locationConfirmed: boolean;
  detectedIntent: string;
  peopleAffected: string;
  summary: string;
  immediateGuidance: string[];
  riskFactors: string[];
  missingInformation: string[];
  warnings: string[];
  evidence: EvidenceItem[];
  extraction: Extraction | null;
  facts: (Fact & {
    id: string;
    detailedStatus: DetailedVerificationStatus;
    authority: string;
    freshness: string;
    userCorrected?: boolean;
  })[];
  contradictions: ContradictionPair[];
  timeline: TimelineEntry[];
  actions: IncidentAction[];
  aiStatus: "ok" | "fallback";
  processingMs: number;
  isDemo?: boolean;
}

export interface ContextFeedItem {
  id: string;
  type: "weather" | "traffic" | "alert" | "safety" | "news";
  title: string;
  detail: string;
  source: string;
  updatedAt: string;
  /** ISO time the source reports for its data (live feeds). */
  observedAt?: string | null;
  url?: string;
  status: "live" | "cached" | "unavailable" | "demo";
  severity?: "info" | "warning" | "critical";
}

export interface TestCaseRecord {
  id: string;
  name: string;
  category:
    | "Unit testing"
    | "Integration testing"
    | "End-to-end testing"
    | "AI accuracy and safety"
    | "Security testing"
    | "Accessibility testing"
    | "Performance testing";
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  origin: "actual_vitest" | "demonstration";
  file: string;
  details: string;
  failureMessage?: string;
}

export function mapVerificationStatus(s: VerificationStatus, requiresReview: boolean): DetailedVerificationStatus {
  if (s === "official_source") return "Verified";
  if (s === "contradicted") return "Conflicting";
  if (s === "document_reported") return requiresReview ? "Needs human review" : "Document reported";
  if (s === "user_reported") return requiresReview ? "Needs human review" : "User reported";
  return "Unverified";
}
