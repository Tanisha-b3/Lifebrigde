import { assessRisk, immediateGuidance } from "@lifebridge/shared";
import type { ComposerSubmitPayload } from "../components/MultimodalComposer";
import type { Lang } from "../i18n";
import type { BackendAnalyzeResponse } from "../services/api";
import {
  mapVerificationStatus,
  type EvidenceItem,
  type IncidentAction,
  type IncidentRecord,
} from "../types/incident";

export function buildEvidenceItems(payload: ComposerSubmitPayload): EvidenceItem[] {
  const items: EvidenceItem[] = [
    {
      id: `ev-txt-${Date.now()}`,
      kind: "text",
      title: "Primary Incident Description",
      content: payload.text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      sourceLabel: "User text input",
      dataStatus: "live",
    },
    ...payload.attachments.map((att) => ({
      id: att.id,
      kind: att.kind as "image" | "document",
      title: att.name,
      mimeType: att.mimeType,
      previewUrl: att.previewUrl,
      sizeBytes: att.sizeBytes,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      sourceLabel: "Uploaded file",
      dataStatus: "live" as const,
    })),
  ];

  if (payload.weatherNote) {
    items.push({
      id: `ev-w-${Date.now()}`,
      kind: "weather",
      title: "Weather Context",
      content: payload.weatherNote,
      timestamp: "Just now",
      sourceLabel: "User-attached weather note",
      dataStatus: "live",
    });
  }
  if (payload.trafficNote) {
    items.push({
      id: `ev-t-${Date.now()}`,
      kind: "traffic",
      title: "Traffic Context",
      content: payload.trafficNote,
      timestamp: "Just now",
      sourceLabel: "User-attached traffic note",
      dataStatus: "live",
    });
  }
  if (payload.newsUrl) {
    items.push({
      id: `ev-n-${Date.now()}`,
      kind: "news",
      title: "External News / Alert Link",
      content: payload.newsUrl,
      timestamp: "Just now",
      sourceLabel: "External link",
      dataStatus: "live",
    });
  }
  return items;
}

export function mapApiResponseToRecord(
  apiRes: BackendAnalyzeResponse,
  payload: ComposerSubmitPayload,
  evidenceItems: EvidenceItem[],
): IncidentRecord {
  return {
    id: apiRes.incident_id,
    title: apiRes.extraction?.summary?.slice(0, 72) || payload.text.slice(0, 72),
    category: payload.categoryHint ?? (apiRes.domain === "disaster" ? "disaster" : "medical"),
    priority: apiRes.priority,
    verificationSummary: apiRes.contradictions.length > 0 ? "Conflicting" : "User reported",
    actionStatusSummary: "Awaiting approval",
    createdAt: new Date().toISOString(),
    location: apiRes.extraction?.location ?? (payload.location || "Not specified"),
    locationConfirmed: Boolean(payload.location),
    detectedIntent:
      apiRes.domain === "disaster"
        ? "Disaster response & evacuation coordination"
        : "Medical emergency triage & handover preparation",
    peopleAffected: apiRes.extraction?.age ? `Patient age ${apiRes.extraction.age}` : "Reported in description",
    summary: apiRes.extraction?.summary || payload.text,
    immediateGuidance: apiRes.immediate_guidance,
    riskFactors: apiRes.extraction?.hazards?.length
      ? apiRes.extraction.hazards
      : apiRes.extraction?.symptoms?.length
        ? apiRes.extraction.symptoms
        : ["Requires responder assessment"],
    missingInformation: apiRes.missing_information,
    warnings: apiRes.warnings,
    evidence: evidenceItems,
    extraction: apiRes.extraction,
    facts: apiRes.facts.map((f, idx) => ({
      ...f,
      id: `fact-${Date.now()}-${idx}`,
      detailedStatus: mapVerificationStatus(f.verification_status, f.requires_review),
      authority: f.verification_status === "official_source" ? "Official directory" : "Primary input",
      freshness: "Just now",
    })),
    contradictions: apiRes.contradictions.map((c, idx) => ({
      id: `con-${Date.now()}-${idx}`,
      key: c.key,
      claimA: {
        value: (c.claims ?? c.values)?.[0]?.value ?? "Claim A",
        source: (c.claims ?? c.values)?.[0]?.source ?? "Source A",
        timestamp: "Just now",
        authority: "Reported",
      },
      claimB: {
        value: (c.claims ?? c.values)?.[1]?.value ?? "Claim B",
        source: (c.claims ?? c.values)?.[1]?.source ?? "Source B",
        timestamp: "Just now",
        authority: "Reported",
      },
      resolutionStatus: "unresolved",
    })),
    timeline: [{ time: "Now", event: "Incident analyzed by LifeBridge AI", source: "System", verified: true }],
    actions: apiRes.actions.map((a): IncidentAction => ({
      id: a.id,
      type: a.type as IncidentAction["type"],
      priority: a.priority,
      title: a.type.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()),
      reason: a.reason,
      responsible: "Caller / On-site responder",
      supportingEvidence: evidenceItems.map((e) => e.title),
      sensitive: a.sensitive,
      status: a.status as IncidentAction["status"],
      auditTrail: [{ timestamp: "Now", actor: "System", event: "Recommended", detail: a.reason }],
    })),
    aiStatus: apiRes.ai_status,
    processingMs: apiRes.timings_ms.total,
  };
}

export function buildFallbackRecord(args: {
  payload: ComposerSubmitPayload;
  combinedText: string;
  lang: Lang;
  evidenceItems: EvidenceItem[];
  startedAt: number;
  error: unknown;
}): IncidentRecord {
  const { payload, combinedText, lang, evidenceItems, startedAt, error } = args;
  const fallback = assessRisk({ text: combinedText });
  return {
    id: `LB-LOCAL-${Date.now().toString().slice(-4)}`,
    title: payload.text.slice(0, 72),
    category: payload.categoryHint ?? "medical",
    priority: fallback.priority,
    verificationSummary: "User reported",
    actionStatusSummary: "Needs attention",
    createdAt: new Date().toISOString(),
    location: payload.location || "Not specified",
    locationConfirmed: Boolean(payload.location),
    detectedIntent: "On-device fallback triage (backend unreachable)",
    peopleAffected: "See description",
    summary: payload.text,
    immediateGuidance: immediateGuidance(fallback.priority, lang, {
      domain: payload.categoryHint === "disaster" ? "disaster" : undefined,
      matchedRules: fallback.matchedRules,
    }),
    riskFactors: fallback.matchedRules.length
      ? fallback.matchedRules.map((r) => r.replace(/_/g, " "))
      : ["Rule-based triage applied"],
    missingInformation: ["Server-side Gemini extraction unavailable"],
    warnings: [
      `Backend API unreachable (${error instanceof Error ? error.message : "network error"}). Showing deterministic on-device guidance.`,
    ],
    evidence: evidenceItems,
    extraction: null,
    facts: [
      {
        id: `f-local-${Date.now()}`,
        fact: payload.text.slice(0, 180),
        source: "User text input",
        verification_status: "user_reported",
        independently_verified: false,
        requires_review: true,
        detailedStatus: "User reported",
        authority: "Primary reporter",
        freshness: "Just now",
      },
    ],
    contradictions: [],
    timeline: [{ time: "Now", event: "On-device fallback triage completed", source: "Risk engine", verified: true }],
    actions: [
      {
        id: `act-local-${Date.now()}`,
        type: "emergency_call",
        priority: 1,
        title: "Prepare 112 Emergency Call Brief",
        reason: "Deterministic triage recommends immediate emergency assistance readiness.",
        responsible: "Caller",
        supportingEvidence: ["User text input"],
        sensitive: true,
        status: "pending_approval",
        auditTrail: [{ timestamp: "Now", actor: "On-device fallback", event: "Recommended", detail: "Offline/fallback mode" }],
      },
    ],
    aiStatus: "fallback",
    processingMs: Date.now() - startedAt,
  };
}
