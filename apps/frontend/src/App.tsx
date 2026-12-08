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
import { IncidentReviewPanel } from "./components/IncidentReviewPanel";
import { ResponderDashboard } from "./components/ResponderDashboard";

async function retryImport<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const key = "lb_chunk_reloaded";
    if (typeof window !== "undefined" && !sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      window.location.reload();
    }
    throw err;
  }
}

const ActionCenterView = lazy(() =>
  retryImport(() => import("./components/ActionCenterView").then((m) => ({ default: m.ActionCenterView }))),
);
const AnalyticsAndHistoryView = lazy(() =>
  retryImport(() => import("./components/AnalyticsAndHistoryView").then((m) => ({ default: m.AnalyticsAndHistoryView }))),
);
const DisasterResponseView = lazy(() =>
  retryImport(() => import("./components/DisasterResponseView").then((m) => ({ default: m.DisasterResponseView }))),
);
const IncidentResultsPage = lazy(() =>
  retryImport(() => import("./components/IncidentResultsPage").then((m) => ({ default: m.IncidentResultsPage }))),
);
const LiveMedicalIntelligenceView = lazy(() =>
  retryImport(() => import("./components/LiveMedicalIntelligenceView").then((m) => ({ default: m.LiveMedicalIntelligenceView }))),
);
const SettingsAndHealthView = lazy(() =>
  retryImport(() => import("./components/SettingsAndHealthView").then((m) => ({ default: m.SettingsAndHealthView }))),
);
const SimplifiedEmergencyMode = lazy(() =>
  retryImport(() => import("./components/SimplifiedEmergencyMode").then((m) => ({ default: m.SimplifiedEmergencyMode }))),
);
const VerificationCenter = lazy(() =>
  retryImport(() => import("./components/VerificationCenter").then((m) => ({ default: m.VerificationCenter }))),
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
  type IncidentRecord,
  type NavSection,
  type ThemeMode,
} from "./types/incident";
import { buildEvidenceItems, buildFallbackRecord, mapApiResponseToRecord } from "./utils/incidentMapper";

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
  const isResponder = authUser?.role === "responder";
  const incidentQueryKey = ["incidents", authUser?.id, authUser?.role];
  const [localFallbackIncidents, setLocalFallbackIncidents] = useState<IncidentRecord[]>([]);
  const incidentsQuery = useQuery({
    queryKey: incidentQueryKey,
    queryFn: fetchIncidentsApi,
    retry: 1,
    enabled: Boolean(authUser),
    refetchOnWindowFocus: true,
    refetchInterval: authUser ? 10_000 : false,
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
    if (isResponder) {
      setActionError("Users create incidents. Open the responder queue to review them.");
      return;
    }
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

    const evidenceItems = buildEvidenceItems(payload);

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

      const newRecord = mapApiResponseToRecord(apiRes, payload, evidenceItems);

      // Show the result immediately; the refetch below replaces it with the stored copy.
      setLocalFallbackIncidents((prev) => [newRecord, ...prev.filter((i) => i.id !== newRecord.id)]);
      setSelectedIncidentId(apiRes.incident_id);
      setAnalyzing(false);
      await qc.invalidateQueries({ queryKey: ["incidents"] }).catch(() => undefined);
      // The server now owns this incident. Keeping the optimistic copy would leave a ghost with dead action IDs
      // if the (in-memory) backend later restarts.
      if (qc.getQueryData<IncidentRecord[]>(incidentQueryKey)?.some((i) => i.id === newRecord.id)) {
        setLocalFallbackIncidents((prev) => prev.filter((i) => i.id !== newRecord.id));
      }
    } catch (err) {
      window.clearInterval(stageTimer);
      if (controller.signal.aborted) {
        setAnalyzing(false);
        return;
      }
      const fallbackRecord = buildFallbackRecord({
        payload,
        combinedText,
        lang,
        evidenceItems,
        startedAt: started,
        error: err,
      });

      setLocalFallbackIncidents((prev) => [{ ...fallbackRecord, isLocalOnly: true }, ...prev]);
      setSelectedIncidentId(fallbackRecord.id);
      setAnalyzing(false);
    }
  }

  async function mutateAction(incidentId: string, actionId: string, mode: "approve" | "execute") {
    if (!isResponder) throw new Error("Only responders can approve or manage actions.");
    setActionError(null);
    const apiCall = mode === "approve" ? approveActionOnlyApi : executeActionOnlyApi;
    const nextStatus = mode === "approve" ? ("prepared" as const) : ("completed" as const);
    const applyLocalStatus = (list: IncidentRecord[] | undefined) =>
      list?.map((inc) =>
        inc.id !== incidentId
          ? inc
          : { ...inc, actions: inc.actions.map((a) => (a.id === actionId ? { ...a, status: nextStatus } : a)) },
      );

    try {
      await apiCall(actionId);
      qc.setQueryData<IncidentRecord[]>(incidentQueryKey, applyLocalStatus);
      await qc.invalidateQueries({ queryKey: ["incidents"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to ${mode} action`;
      if (msg.includes("(401)")) {
        setAuthSession(null);
        setAuthUser(null);
        setLocalFallbackIncidents([]);
        qc.removeQueries({ queryKey: ["incidents"] });
        setAuthOpen(true);
        setActionError(`Your session expired — please sign in again to ${mode} actions.`);
        throw err;
      }
      if (msg.includes("(409)") || /expired|approval/i.test(msg)) {
        await qc.invalidateQueries({ queryKey: ["incidents"] });
      }
      setActionError(msg);
      throw err;
    }
  }

  const handleApproveAction = (incidentId: string, actionId: string) => mutateAction(incidentId, actionId, "approve");
  const handleExecuteAction = (incidentId: string, actionId: string) => mutateAction(incidentId, actionId, "execute");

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
            qc.removeQueries({ queryKey: ["incidents"] });
            setLocalFallbackIncidents([]);
            setActiveNav("overview");
            setAuthUser({
              id: "demo-user",
              name: "Demo Judge",
              email: "demo@lifebridge.local",
              role: "user",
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
            qc.removeQueries({ queryKey: ["incidents"] });
            setLocalFallbackIncidents([]);
            setActiveNav("overview");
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
      userRole={authUser.role}
      onOpenAuth={() => setAuthOpen(true)}
    >
      <p className="mb-4 text-xs font-semibold text-[var(--lb-muted)]">{isResponder ? "Responder · Respond to and approve incidents" : "User · Create incidents and track responder updates"}</p>
      {selectedIncident && <IncidentReviewPanel key={selectedIncident.id} incident={selectedIncident} isResponder={isResponder} onUpdated={(updated) => {
        qc.setQueryData<IncidentRecord[]>(incidentQueryKey, (previous) => previous?.map((inc) => inc.id === updated.id ? updated : inc));
        void qc.invalidateQueries({ queryKey: ["incidents"] });
      }} />}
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
            canApprove={isResponder}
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
        ) : isResponder && (activeNav === "overview" || activeNav === "new-incident") ? (
          <ResponderDashboard incidents={incidents} onViewIncident={setSelectedIncidentId} loading={incidentsQuery.isLoading} error={incidentsQuery.isError} onRefresh={() => { void incidentsQuery.refetch(); }} />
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
            canManage={isResponder}
            incidents={incidents}
            onApproveAction={(incidentId, actionId) => { void handleApproveAction(incidentId, actionId).catch(() => undefined); }}
            onExecuteAction={(incidentId, actionId) => { void handleExecuteAction(incidentId, actionId).catch(() => undefined); }}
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
          abortRef.current?.abort();
          setAnalyzing(false);
          qc.removeQueries({ queryKey: ["incidents"] });
          setLocalFallbackIncidents([]);
          setVerificationIncidentId(null);
          setActionError(null);
          setActiveNav("overview");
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
