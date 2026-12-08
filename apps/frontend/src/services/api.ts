import type { AnalyzeRequest, Extraction, Fact, Priority } from "@lifebridge/shared";
import {
  mapVerificationStatus,
  type ContextFeedItem,
  type IncidentAction,
  type IncidentRecord,
} from "../types/incident";

const API_BASE = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ?? ""
).replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export interface BackendAnalyzeResponse {
  incident_id: string;
  domain: string;
  priority: Priority;
  immediate_guidance: string[];
  extraction: Extraction | null;
  facts: Fact[];
  contradictions: { key: string; values?: { value: string; source: string }[]; claims?: { value: string; source: string }[] }[];
  missing_information: string[];
  actions: { id: string; type: string; priority: number; reason: string; sensitive: boolean; status: string }[];
  warnings: string[];
  diagnosis: null;
  ai_status: "ok" | "fallback";
  timings_ms: { total: number };
}

export interface BackendStoredIncident {
  id: string;
  reviewStatus?: IncidentRecord["reviewStatus"];
  responses?: IncidentRecord["responses"];
  approvedBy?: string;
  approvedAt?: string;
  ownerId: string;
  title: string;
  domain: "medical" | "disaster";
  priority: Priority;
  status: string;
  location?: string;
  summary: string;
  immediateGuidance: string[];
  missingInformation: string[];
  warnings: string[];
  aiStatus: "ok" | "fallback";
  processingMs: number;
  createdAt: string;
  updatedAt: string;
  evidence: {
    id: string;
    kind: "text" | "image" | "document" | "audio" | "external";
    title: string;
    content?: string;
    mimeType?: string;
    sizeBytes?: number;
    sourceLabel: string;
    createdAt: string;
  }[];
  facts: (Fact & {
    id: string;
    version: number;
    userCorrected: boolean;
    updatedAt: string;
  })[];
  contradictions: {
    id: string;
    key: string;
    claims: { value: string; source: string }[];
    resolutionStatus: "unresolved" | "resolved_by_user";
    resolvedNote?: string;
  }[];
  actions: {
    id: string;
    type: string;
    priority: number;
    reason: string;
    sensitive: boolean;
    status: string;
    lifecycleStatus: string;
    auditTrail: { timestamp?: string; createdAt?: string; actor: string; event: string; detail: string }[];
  }[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "responder";
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

const AUTH_STORAGE_KEY = "lifebridge_auth_session";

export function getAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AuthSession;
    if ((session.user.role as string) === "citizen") session.user.role = "user";
    if (session.user.role !== "user" && session.user.role !== "responder") return null;
    return session;
  } catch {
    return null;
  }
}

export function setAuthSession(session: AuthSession | null) {
  try {
    if (session) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function getAuthHeader(): string {
  const s = getAuthSession();
  return s?.token ? `Bearer ${s.token}` : "Bearer user:demo-user";
}

export async function signupApi(input: {
  name: string;
  email: string;
  password: string;
  role: "user" | "responder";
}): Promise<AuthSession> {
  const res = await fetch(apiUrl("/api/v1/auth/signup"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.message ?? body?.error ?? `Signup failed (${res.status})`);
  const session = body as AuthSession;
  setAuthSession(session);
  return session;
}

export async function loginApi(input: { email: string; password: string }): Promise<AuthSession> {
  const res = await fetch(apiUrl("/api/v1/auth/login"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.message ?? body?.error ?? `Login failed (${res.status})`);
  const session = body as AuthSession;
  setAuthSession(session);
  return session;
}

export function mapStoredIncidentToUi(inc: BackendStoredIncident): IncidentRecord {
  return {
    id: inc.id,
    reviewStatus: inc.reviewStatus ?? "pending",
    responses: inc.responses ?? [],
    approvedBy: inc.approvedBy,
    approvedAt: inc.approvedAt,
    title: inc.title,
    category: inc.domain,
    priority: inc.priority,
    verificationSummary: inc.contradictions.some((c) => c.resolutionStatus === "unresolved")
      ? "Conflicting"
      : inc.facts.some((f) => f.requires_review)
        ? "Needs human review"
        : "User reported",
    actionStatusSummary: inc.actions.every((a) => a.lifecycleStatus === "COMPLETED")
      ? "Completed"
      : inc.actions.some((a) => a.lifecycleStatus === "AWAITING_APPROVAL")
        ? "Awaiting approval"
        : "Needs attention",
    createdAt: inc.createdAt,
    location: inc.location ?? "Not specified",
    locationConfirmed: Boolean(inc.location),
    detectedIntent:
      inc.domain === "disaster"
        ? "Disaster response & evacuation coordination"
        : "Medical emergency triage & handover preparation",
    peopleAffected: "See incident details",
    summary: inc.summary,
    immediateGuidance: inc.immediateGuidance,
    riskFactors: inc.facts.slice(0, 3).map((f) => f.fact),
    missingInformation: inc.missingInformation,
    warnings: inc.warnings,
    evidence: inc.evidence.map((e) => ({
      id: e.id,
      kind: e.kind === "external" ? "news" : e.kind,
      title: e.title,
      content: e.content ?? (e.kind === "text" ? inc.summary : undefined),
      mimeType: e.mimeType,
      sizeBytes: e.sizeBytes,
      timestamp: new Date(e.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      createdAt: e.createdAt,
      sourceLabel: e.sourceLabel,
      dataStatus: inc.id.startsWith("LB-DEMO") ? "demo" : "live",
    })),
    extraction: null,
    facts: inc.facts.map((f) => ({
      ...f,
      detailedStatus: mapVerificationStatus(f.verification_status, f.requires_review),
      authority: f.verification_status === "official_source" ? "Official directory" : "Primary input",
      freshness: "Backend persisted",
    })),
    contradictions: inc.contradictions.map((c) => ({
      id: c.id,
      key: c.key,
      claimA: {
        value: c.claims[0]?.value ?? "Claim A",
        source: c.claims[0]?.source ?? "Source A",
        timestamp: "Reported",
        authority: "Reported",
      },
      claimB: {
        value: c.claims[1]?.value ?? "Claim B",
        source: c.claims[1]?.source ?? "Source B",
        timestamp: "Reported",
        authority: "Reported",
      },
      resolutionStatus: c.resolutionStatus,
      resolvedNote: c.resolvedNote,
    })),
    timeline: [{ time: "Now", event: "Loaded from backend repository", source: "Backend API", verified: true }],
    actions: inc.actions.map((a): IncidentAction => ({
      id: a.id,
      type: a.type as IncidentAction["type"],
      priority: a.priority,
      title: a.type.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()),
      reason: a.reason,
      responsible: "Caller / On-site responder",
      supportingEvidence: inc.evidence.map((e) => e.title),
      sensitive: a.sensitive,
      status:
        a.lifecycleStatus === "COMPLETED"
          ? "completed"
          : a.lifecycleStatus === "APPROVED"
            ? "prepared"
            : a.lifecycleStatus === "FAILED"
              ? "failed"
              : a.lifecycleStatus === "PROPOSED"
                ? "recommended"
                : "pending_approval",
      auditTrail: a.auditTrail.map((t) => ({
        timestamp: t.timestamp ?? t.createdAt ?? "Now",
        actor: t.actor,
        event: t.event,
        detail: t.detail,
      })),
    })),
    aiStatus: inc.aiStatus,
    processingMs: inc.processingMs,
    isDemo: inc.id.startsWith("LB-DEMO"),
  };
}

export async function fetchIncidentsApi(): Promise<IncidentRecord[]> {
  const res = await fetch(apiUrl("/api/v1/incidents?limit=50"), {
    headers: { authorization: getAuthHeader() },
  });
  if (!res.ok) throw new Error(`Failed to fetch incidents (${res.status})`);
  const data = (await res.json()) as { items: BackendStoredIncident[] };
  return data.items.map(mapStoredIncidentToUi);
}

export async function respondToIncidentApi(incidentId: string, message: string): Promise<IncidentRecord> {
  return updateIncidentReview(incidentId, "responses", { message });
}

export async function approveIncidentApi(incidentId: string): Promise<IncidentRecord> {
  return updateIncidentReview(incidentId, "approve", {});
}

async function updateIncidentReview(incidentId: string, operation: string, body: object): Promise<IncidentRecord> {
  const res = await fetch(apiUrl(`/api/v1/incidents/${encodeURIComponent(incidentId)}/${operation}`), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? data.error ?? `Request failed (${res.status})`);
  return mapStoredIncidentToUi(data as BackendStoredIncident);
}

export interface LiveContextResponse {
  place: { name: string; lat: number; lon: number };
  fetchedAt: string;
  items: ContextFeedItem[];
}

export async function fetchLiveContextApi(
  place?: string,
  coords?: { lat: number; lon: number },
): Promise<LiveContextResponse> {
  const qs = new URLSearchParams();
  if (coords) {
    qs.set("lat", String(coords.lat));
    qs.set("lon", String(coords.lon));
  }
  if (place) qs.set("place", place);
  const res = await fetch(apiUrl(`/api/v1/context/feed?${qs}`), {
    headers: { authorization: getAuthHeader() },
    signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(8000) : undefined,
  });
  if (!res.ok) throw new Error(`Failed to fetch live context (${res.status})`);
  return (await res.json()) as LiveContextResponse;
}

export async function fetchContextFeedApi(place?: string): Promise<ContextFeedItem[]> {
  return (await fetchLiveContextApi(place)).items;
}

export async function analyzeIncidentApi(
  payload: AnalyzeRequest,
  signal?: AbortSignal,
): Promise<BackendAnalyzeResponse> {
  const res = await fetch(apiUrl("/api/v1/incidents"), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: getAuthHeader(),
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as BackendAnalyzeResponse;
}

const GONE_MESSAGE =
  "The server no longer has this action (it may have restarted and cleared in-memory data). Refresh and re-run the analysis.";

export async function approveActionOnlyApi(actionId: string) {
  const appRes = await fetch(apiUrl(`/api/v1/actions/${encodeURIComponent(actionId)}/approve`), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify({}),
  });
  if (appRes.status === 404) throw new Error(GONE_MESSAGE);
  if (!appRes.ok) {
    const body = await appRes.json().catch(() => ({}));
    throw new Error(body?.message ?? `Approval failed (${appRes.status})`);
  }
  return appRes.json();
}

export async function executeActionOnlyApi(actionId: string) {
  const execRes = await fetch(apiUrl(`/api/v1/actions/${encodeURIComponent(actionId)}/execute`), {
    method: "POST",
    headers: { authorization: getAuthHeader() },
  });
  if (execRes.status === 404) throw new Error(GONE_MESSAGE);
  if (!execRes.ok) {
    const body = await execRes.json().catch(() => ({}));
    throw new Error(body?.message ?? `Execution failed (${execRes.status})`);
  }
  return execRes.json();
}

export async function approveAndExecuteActionApi(actionId: string) {
  await approveActionOnlyApi(actionId);
  return executeActionOnlyApi(actionId);
}

export async function patchFactApi(factId: string, fact: string) {
  const res = await fetch(apiUrl(`/api/v1/facts/${encodeURIComponent(factId)}`), {
    method: "PATCH",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify({ fact }),
  });
  if (!res.ok) throw new Error(`Fact update failed (${res.status})`);
  return res.json();
}

export async function updateIncidentLocationApi(incidentId: string, location: string) {
  const res = await fetch(apiUrl(`/api/v1/incidents/${encodeURIComponent(incidentId)}/location`), {
    method: "PATCH",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify({ location }),
  });
  if (!res.ok) throw new Error(`Location update failed (${res.status})`);
  return res.json() as Promise<{ incidentId: string; location: string; updatedAt: string }>;
}

export async function resolveContradictionApi(contradictionId: string, note: string) {
  const res = await fetch(apiUrl(`/api/v1/contradictions/${encodeURIComponent(contradictionId)}/resolve`), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify({ note }),
  });
  if (!res.ok) throw new Error(`Contradiction resolution failed (${res.status})`);
  return res.json();
}

export function subscribeIncidentEvents(
  incidentId: string,
  onEvent: (evt: { event: string; stage: string; status: string }) => void,
): () => void {
  const source = new EventSource(apiUrl(`/api/v1/incidents/${encodeURIComponent(incidentId)}/events`));
  const handler = (e: MessageEvent) => {
    try {
      onEvent(JSON.parse(e.data));
    } catch {
      // ignore malformed heartbeat/event
    }
  };
  source.addEventListener("analysis.stage", handler);
  source.addEventListener("analysis.completed", handler);
  source.addEventListener("analysis.failed", handler);
  source.addEventListener("analysis.cancelled", handler);
  return () => source.close();
}

export interface AssistantReply {
  reply: string;
  emergency: boolean;
  priority: Priority;
  source: "ai" | "rules";
}

export async function chatApi(
  messages: { role: "user" | "assistant"; content: string }[],
  language: "en" | "hi",
  incidentId?: string,
  signal?: AbortSignal,
): Promise<AssistantReply> {
  const res = await fetch(apiUrl("/api/v1/assistant/chat"), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify({ messages: messages.slice(-12), language, incidentId }),
    signal,
  });
  if (!res.ok) throw new Error(`Assistant request failed (${res.status})`);
  return (await res.json()) as AssistantReply;
}

export interface CopilotReply extends AssistantReply {
  toolTraces?: { tool: string; status: string; durationMs: number; summary: string }[];
  citations?: { id: string; title: string; authority: string; sourceUrl: string }[];
}

export async function sendCopilotMessageApi(
  messages: { role: "user" | "assistant"; content: string }[],
  language: "en" | "hi",
  incidentId?: string,
  signal?: AbortSignal,
): Promise<CopilotReply> {
  const res = await fetch(apiUrl("/api/v1/ai/copilot"), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify({ messages: messages.slice(-12), language, incidentId }),
    signal,
  });
  if (!res.ok) throw new Error(`Copilot request failed (${res.status})`);
  return (await res.json()) as CopilotReply;
}

export interface FollowUpQuestionDto {
  id: string;
  question: string;
  reason: string;
  priority: "critical" | "high" | "normal";
  targetField: string;
  answerType: "text" | "number" | "boolean" | "location";
  supportingFactIds: string[];
}

export async function fetchFollowUpQuestionsApi(incidentId: string): Promise<FollowUpQuestionDto[]> {
  const res = await fetch(apiUrl(`/api/v1/incidents/${encodeURIComponent(incidentId)}/questions`), {
    headers: { authorization: getAuthHeader() },
  });
  if (!res.ok) throw new Error(`Questions fetch failed (${res.status})`);
  const body = (await res.json()) as { questions: FollowUpQuestionDto[] };
  return body.questions;
}

export async function submitFollowUpAnswerApi(incidentId: string, field: string, answer: string) {
  const res = await fetch(apiUrl(`/api/v1/incidents/${encodeURIComponent(incidentId)}/answers`), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: getAuthHeader() },
    body: JSON.stringify({ field, answer }),
  });
  if (!res.ok) throw new Error(`Answer submit failed (${res.status})`);
  return res.json();
}

export interface AiEvaluationSummaryDto {
  measuredAt: string;
  totalScenarios: number;
  passedScenarios: number;
  passRatePct: number;
  safetyViolations: number;
  durationMs: number;
  note: string;
  categories: { category: string; total: number; passed: number; safetyViolations: number }[];
}

export async function fetchAiEvaluationApi(): Promise<AiEvaluationSummaryDto> {
  const res = await fetch(apiUrl("/api/v1/ai/evaluation"), {
    headers: { authorization: getAuthHeader() },
  });
  if (!res.ok) throw new Error(`Evaluation fetch failed (${res.status})`);
  return (await res.json()) as AiEvaluationSummaryDto;
}
