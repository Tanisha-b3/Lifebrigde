import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { assessRisk, immediateGuidance } from "@lifebridge/shared";
import { AuthModal } from "./components/AuthModal";
import { LandingPage } from "./components/LandingPage";
import { AnalysisProgress } from "./components/AnalysisProgress";
import { AppShell } from "./components/AppShell";
import { AssistantWidget } from "./components/AssistantWidget";
import { MultimodalComposer, type ComposerSubmitPayload } from "./components/MultimodalComposer";
import { OverviewDashboard } from "./components/OverviewDashboard";

const ActionCenterView = lazy(() =>
  import("./components/ActionCenterView").then((m) => ({ default: m.ActionCenterView })),
);
const AnalyticsAndHistoryView = lazy(() =>
  import("./components/AnalyticsAndHistoryView").then((m) => ({ default: m.AnalyticsAndHistoryView })),
);
const DisasterResponseView = lazy(() =>
  import("./components/DisasterResponseView").then((m) => ({ default: m.DisasterResponseView })),
);
const IncidentResultsPage = lazy(() =>
  import("./components/IncidentResultsPage").then((m) => ({ default: m.IncidentResultsPage })),
);
const LiveMedicalIntelligenceView = lazy(() =>
  import("./components/LiveMedicalIntelligenceView").then((m) => ({ default: m.LiveMedicalIntelligenceView })),
);
const SettingsAndHealthView = lazy(() =>
  import("./components/SettingsAndHealthView").then((m) => ({ default: m.SettingsAndHealthView })),
);
const SimplifiedEmergencyMode = lazy(() =>
  import("./components/SimplifiedEmergencyMode").then((m) => ({ default: m.SimplifiedEmergencyMode })),
);
const VerificationCenter = lazy(() =>
  import("./components/VerificationCenter").then((m) => ({ default: m.VerificationCenter })),
);

function ViewLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-200 bg-white/80 p-6 text-sm text-slate-600"
    >
      Loading workspace view…
    </div>
  );
}
import type { Lang } from "./i18n";
import { describePosition } from "./services/geocode";
import {
  analyzeIncidentApi,
  approveActionOnlyApi,
  executeActionOnlyApi,
  fetchIncidentsApi,
  getAuthSession,
  patchFactApi,
  resolveContradictionApi,
  setAuthSession,
  updateIncidentLocationApi,
  type AuthUser,
} from "./services/api";
import {
  mapVerificationStatus,
  type EvidenceItem,
  type IncidentAction,
  type IncidentRecord,
  type NavSection,
  type ThemeMode,
} from "./types/incident";

const queryClient = new QueryClient();

function LifeBridgeWorkspace() {
  const [activeNav, setActiveNav] = useState<NavSection>("overview");
  const [lang, setLang] = useState<Lang>("en");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [fontScale, setFontScale] = useState(1);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [location, setLocation] = useState("");
  const [locationConsent, setLocationConsent] = useState(false);
  const [simplifiedMode, setSimplifiedMode] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getAuthSession()?.user ?? null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  const qc = useQueryClient();
  const [localFallbackIncidents, setLocalFallbackIncidents] = useState<IncidentRecord[]>([]);
  const incidentsQuery = useQuery({
    queryKey: ["incidents"],
    queryFn: fetchIncidentsApi,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  // Server records win; local records (offline fallback, or a just-analysed result the list
  // has not returned yet) are shown only when the server list does not already contain them.
  const serverIncidents = incidentsQuery.data ?? [];
  const serverIds = new Set(serverIncidents.map((i) => i.id));
  const incidents = [
    ...localFallbackIncidents.filter((i) => !serverIds.has(i.id)),
    ...serverIncidents,
  ];
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [verificationIncidentId, setVerificationIncidentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Analysis progress state
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<ComposerSubmitPayload | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Automatically detect GPS location when browser permission is available/granted
  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const label = await describePosition(pos);
        setLocation((prev) => prev || label);
        setLocationConsent(true);
      },
      () => {
        // Permission denied or unavailable; leave empty without dummy fallback
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300_000 },
    );
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("hc", theme === "high-contrast");
    root.classList.toggle("reduce-motion", reducedMotion);
    root.style.setProperty("--lb-font-scale", String(fontScale));
  }, [lang, theme, fontScale, reducedMotion]);

  async function runAnalysis(payload: ComposerSubmitPayload) {
    setLastPayload(payload);
    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysisStage(0);
    setSelectedIncidentId(null);

    const controller = new AbortController();
    abortRef.current = controller;

    const stageTimer = window.setInterval(() => {
      setAnalysisStage((prev) => (prev < 5 ? prev + 1 : prev));
    }, 350);

    const started = Date.now();
    const combinedText = [
      payload.text,
      payload.weatherNote ? `Weather: ${payload.weatherNote}` : "",
      payload.trafficNote ? `Traffic: ${payload.trafficNote}` : "",
      payload.newsUrl ? `Reference URL: ${payload.newsUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const evidenceItems: EvidenceItem[] = [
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
      evidenceItems.push({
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
      evidenceItems.push({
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
      evidenceItems.push({
        id: `ev-n-${Date.now()}`,
        kind: "news",
        title: "External News / Alert Link",
        content: payload.newsUrl,
        timestamp: "Just now",
        sourceLabel: "External link",
        dataStatus: "live",
      });
    }

    try {
      const apiRes = await analyzeIncidentApi(
        {
          text: combinedText,
          language: lang,
          domain: payload.domain,
          location: payload.location || (locationConsent ? location : undefined),
          consentToProcess: true,
          attachments: payload.attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            dataBase64: a.dataBase64,
          })),
        },
        controller.signal,
      );

      window.clearInterval(stageTimer);
      setAnalysisStage(6);

      const newRecord: IncidentRecord = {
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

      // Show the result immediately; the refetch below replaces it with the stored copy.
      setLocalFallbackIncidents((prev) => [newRecord, ...prev.filter((i) => i.id !== newRecord.id)]);
      setSelectedIncidentId(apiRes.incident_id);
      setAnalyzing(false);
      await qc.invalidateQueries({ queryKey: ["incidents"] }).catch(() => undefined);
      // The server now owns this incident. Keeping the optimistic copy would leave a ghost with dead action IDs
      // if the (in-memory) backend later restarts.
      if (qc.getQueryData<IncidentRecord[]>(["incidents"])?.some((i) => i.id === newRecord.id)) {
        setLocalFallbackIncidents((prev) => prev.filter((i) => i.id !== newRecord.id));
      }
    } catch (err) {
      window.clearInterval(stageTimer);
      if (controller.signal.aborted) {
        setAnalyzing(false);
        return;
      }
      // Graceful on-device fallback if backend is unreachable
      const fallback = assessRisk({ text: combinedText });
      const fallbackId = `LB-LOCAL-${Date.now().toString().slice(-4)}`;
      const fallbackRecord: IncidentRecord = {
        id: fallbackId,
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
        immediateGuidance: immediateGuidance(fallback.priority, lang, { domain: payload.categoryHint === "disaster" ? "disaster" : undefined, matchedRules: fallback.matchedRules }),
        riskFactors: fallback.matchedRules.length ? fallback.matchedRules.map((r) => r.replace(/_/g, " ")) : ["Rule-based triage applied"],
        missingInformation: ["Server-side Gemini extraction unavailable"],
        warnings: [
          `Backend API unreachable (${err instanceof Error ? err.message : "network error"}). Showing deterministic on-device guidance.`,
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
        processingMs: Date.now() - started,
      };

      setLocalFallbackIncidents((prev) => [fallbackRecord, ...prev]);
      setSelectedIncidentId(fallbackRecord.id);
      setAnalyzing(false);
    }
  }

  async function handleApproveAction(incidentId: string, actionId: string) {
    setActionError(null);
    try {
      await approveActionOnlyApi(actionId);
      qc.setQueryData<IncidentRecord[]>(["incidents"], (old) =>
        old?.map((inc) =>
          inc.id !== incidentId
            ? inc
            : {
                ...inc,
                actions: inc.actions.map((a) => (a.id === actionId ? { ...a, status: "prepared" as const } : a)),
              },
        ),
      );
      await qc.invalidateQueries({ queryKey: ["incidents"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to approve/prepare action";
      if (msg.includes("(401)")) {
        setAuthSession(null);
        if (authUser?.id === "demo-user") {
          try {
            await approveActionOnlyApi(actionId);
            await qc.invalidateQueries({ queryKey: ["incidents"] });
            return;
          } catch (retryErr) {
            setActionError(retryErr instanceof Error ? retryErr.message : msg);
            return;
          }
        }
        setAuthOpen(true);
        setActionError("Your session expired — please sign in again to approve actions.");
        return;
      }
      const isLocal = localFallbackIncidents.some((i) => i.id === incidentId);
      if (isLocal) {
        setLocalFallbackIncidents((prev) =>
          prev.map((inc) =>
            inc.id !== incidentId
              ? inc
              : {
                  ...inc,
                  actions: inc.actions.map((a) => (a.id === actionId ? { ...a, status: "prepared" as const } : a)),
                },
          ),
        );
      } else {
        setActionError(msg);
      }
    }
  }

  async function handleExecuteAction(incidentId: string, actionId: string) {
    setActionError(null);
    try {
      await executeActionOnlyApi(actionId);
      qc.setQueryData<IncidentRecord[]>(["incidents"], (old) =>
        old?.map((inc) =>
          inc.id !== incidentId
            ? inc
            : {
                ...inc,
                actions: inc.actions.map((a) => (a.id === actionId ? { ...a, status: "completed" as const } : a)),
              },
        ),
      );
      await qc.invalidateQueries({ queryKey: ["incidents"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to complete action";
      if (msg.includes("(401)")) {
        setAuthSession(null);
        if (authUser?.id === "demo-user") {
          try {
            await executeActionOnlyApi(actionId);
            await qc.invalidateQueries({ queryKey: ["incidents"] });
            return;
          } catch (retryErr) {
            setActionError(retryErr instanceof Error ? retryErr.message : msg);
            return;
          }
        }
        setAuthOpen(true);
        setActionError("Your session expired — please sign in again to complete actions.");
        return;
      }
      setActionError(msg);
    }
  }

  async function handleUpdateFact(incidentId: string, factId: string, newText: string) {
    try {
      await patchFactApi(factId, newText);
      await qc.invalidateQueries({ queryKey: ["incidents"] });
    } catch {
      setLocalFallbackIncidents((prev) =>
        prev.map((inc) =>
          inc.id !== incidentId
            ? inc
            : {
                ...inc,
                facts: inc.facts.map((f) => (f.id === factId ? { ...f, fact: newText, userCorrected: true } : f)),
              },
        ),
      );
    }
  }

  async function handleUpdateLocation(incidentId: string, nextLocation: string) {
    try {
      await updateIncidentLocationApi(incidentId, nextLocation);
      await qc.invalidateQueries({ queryKey: ["incidents"] });
    } catch {
      setLocalFallbackIncidents((prev) =>
        prev.map((inc) => (inc.id === incidentId ? { ...inc, location: nextLocation, locationConfirmed: true } : inc)),
      );
    }
  }

  async function handleResolveContradiction(incidentId: string, contradictionId: string, note: string) {
    try {
      await resolveContradictionApi(contradictionId, note);
      await qc.invalidateQueries({ queryKey: ["incidents"] });
    } catch {
      setLocalFallbackIncidents((prev) =>
        prev.map((inc) =>
          inc.id !== incidentId
            ? inc
            : {
                ...inc,
                contradictions: inc.contradictions.map((c) =>
                  c.id === contradictionId ? { ...c, resolutionStatus: "resolved_by_user", resolvedNote: note } : c,
                ),
              },
        ),
      );
    }
  }

  if (simplifiedMode) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <SimplifiedEmergencyMode
          lang={lang}
          onExit={() => setSimplifiedMode(false)}
          onQuickSubmit={(text, files) => {
            setSimplifiedMode(false);
            runAnalysis({
              text,
              location: locationConsent ? location : "",
              attachments: files.map((f, i) => ({
                id: `simple-${i}`,
                name: f.name,
                mimeType: f.type,
                sizeBytes: f.size,
                dataBase64: "",
                kind: f.type.startsWith("image/") ? "image" : "document",
                progress: 100,
              })),
            });
          }}
        />
      </Suspense>
    );
  }

  if (!authUser) {
    return (
      <>
        <LandingPage
          onSignIn={() => {
            setAuthMode("login");
            setAuthOpen(true);
          }}
          onGetStarted={() => {
            setAuthMode("signup");
            setAuthOpen(true);
          }}
          onExperienceDemo={() => {
            setAuthSession(null);
            setAuthUser({
              id: "demo-user",
              name: "Demo Judge",
              email: "demo@lifebridge.local",
              role: "citizen",
            });
            setSelectedIncidentId(null);
            void qc.invalidateQueries({ queryKey: ["incidents"] });
          }}
          onOpenEmergencyMode={() => setSimplifiedMode(true)}
        />
        <AuthModal
          key={authMode}
          open={authOpen}
          initialMode={authMode}
          user={null}
          onClose={() => setAuthOpen(false)}
          onOpenEmergencyMode={() => setSimplifiedMode(true)}
          onAuthenticated={(u) => {
            setAuthUser(u);
            setAuthOpen(false);
            setSelectedIncidentId(null);
            void qc.invalidateQueries({ queryKey: ["incidents"] });
          }}
        />
      </>
    );
  }

  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId) ?? null;

  const immediateLocal = lastPayload ? assessRisk({ text: lastPayload.text }) : null;

  return (
    <AppShell
      activeNav={activeNav}
      onNavigate={(nav) => {
        setActiveNav(nav);
        setSelectedIncidentId(null);
      }}
      lang={lang}
      onLangChange={setLang}
      theme={theme}
      onThemeChange={setTheme}
      fontScale={fontScale}
      onFontScaleChange={setFontScale}
      reducedMotion={reducedMotion}
      onReducedMotionChange={setReducedMotion}
      online={online}
      location={location}
      locationConsent={locationConsent}
      onLocationChange={(loc, consent) => {
        setLocation(loc);
        setLocationConsent(consent);
      }}
      onOpenSimplifiedMode={() => setSimplifiedMode(true)}
      incidents={incidents}
      onSelectIncident={(id) => {
        setSelectedIncidentId(id);
        setActiveNav("overview");
      }}
      userName={authUser?.name ?? null}
      onOpenAuth={() => setAuthOpen(true)}
    >
      {actionError && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-critical">
          {actionError}
        </div>
      )}
      <Suspense fallback={<ViewLoadingFallback />}>
        {analyzing ? (
          <AnalysisProgress
            lang={lang}
            activeStage={analysisStage}
            immediatePriority={immediateLocal?.priority}
            immediateSteps={immediateLocal ? immediateGuidance(immediateLocal.priority, lang, { matchedRules: immediateLocal.matchedRules }) : []}
            error={analysisError}
            onCancel={() => {
              abortRef.current?.abort();
              setAnalyzing(false);
            }}
            onRetry={() => lastPayload && runAnalysis(lastPayload)}
          />
        ) : selectedIncident ? (
          <IncidentResultsPage
            lang={lang}
            incident={selectedIncident}
            onBack={() => setSelectedIncidentId(null)}
            onApproveAction={handleApproveAction}
            onUpdateFact={handleUpdateFact}
            onConfirmLocation={handleUpdateLocation}
            onOpenVerification={() => {
              setVerificationIncidentId(selectedIncident.id);
              setSelectedIncidentId(null);
              setActiveNav("verification");
            }}
          />
        ) : activeNav === "overview" ? (
          <OverviewDashboard
            lang={lang}
            incidents={incidents}
            defaultLocation={locationConsent ? location : ""}
            busy={analyzing}
            onSubmitIncident={runAnalysis}
            onViewIncident={(id) => setSelectedIncidentId(id)}
            onUpdateLocation={handleUpdateLocation}
            onApproveAction={handleApproveAction}
            onNavigate={setActiveNav}
          />
        ) : activeNav === "new-incident" ? (
          <MultimodalComposer
            lang={lang}
            defaultLocation={locationConsent ? location : ""}
            busy={analyzing}
            onSubmit={runAnalysis}
          />
        ) : activeNav === "live-intelligence" || activeNav === "medical" ? (
          <LiveMedicalIntelligenceView
            key={activeNav}
            incidents={incidents}
            initialTab={activeNav === "medical" ? "medical" : "live"}
            onOpenIncident={(id) => {
              setSelectedIncidentId(id);
              setActiveNav("overview");
            }}
          />
        ) : activeNav === "disaster" || activeNav === "road-safety" ? (
          <DisasterResponseView
            mode={activeNav === "road-safety" ? "road_safety" : "disaster"}
            incidents={incidents}
            defaultLocation={locationConsent ? location : ""}
            onOpenIncident={(id) => {
              setSelectedIncidentId(id);
              setActiveNav("overview");
            }}
          />
        ) : activeNav === "action-center" ? (
          <ActionCenterView
            incidents={incidents}
            onApproveAction={handleApproveAction}
            onExecuteAction={handleExecuteAction}
          />
        ) : activeNav === "verification" ? (
          <VerificationCenter
            incidents={incidents}
            selectedIncidentId={verificationIncidentId ?? incidents[0]?.id ?? ""}
            onSelectIncident={(id) => setVerificationIncidentId(id)}
            onResolveContradiction={handleResolveContradiction}
          />
        ) : activeNav === "history" || activeNav === "analytics" ? (
          <AnalyticsAndHistoryView
            mode={activeNav}
            incidents={incidents}
            onViewIncident={(id) => {
              setSelectedIncidentId(id);
              setActiveNav("overview");
            }}
          />
        ) : (
          <SettingsAndHealthView
            theme={theme}
            onThemeChange={setTheme}
            fontScale={fontScale}
            onFontScaleChange={setFontScale}
            reducedMotion={reducedMotion}
            onReducedMotionChange={setReducedMotion}
            onClearSessionIncidents={() => {
              setLocalFallbackIncidents([]);
              qc.invalidateQueries({ queryKey: ["incidents"] });
              setSelectedIncidentId(null);
            }}
          />
        )}
      </Suspense>
      <AssistantWidget lang={lang} incidentId={selectedIncidentId ?? undefined} />
      <AuthModal
        open={authOpen}
        user={authUser}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(u) => {
          if (!u) setAuthSession(null);
          setAuthUser(u);
          setSelectedIncidentId(null);
          void qc.invalidateQueries({ queryKey: ["incidents"] });
        }}
      />
    </AppShell>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LifeBridgeWorkspace />
    </QueryClientProvider>
  );
}
