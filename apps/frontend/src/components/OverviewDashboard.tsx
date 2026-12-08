import { useEffect, useMemo, useRef, useState } from "react";
import type { Priority } from "@lifebridge/shared";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CloudRain,
  FileText,
  Flame,
  HeartPulse,
  Image as ImageIcon,
  Layers,
  Link2,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  PhoneCall,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Waves,
} from "lucide-react";
import { SCENARIO_CHIPS } from "../data/demoData";
import { T, type Lang } from "../i18n";
import { useLiveContext } from "../useLiveContext";
import type { IncidentRecord, NavSection } from "../types/incident";
import { useSpeech } from "../useSpeech";
import type { ComposerAttachment, ComposerSubmitPayload } from "./MultimodalComposer";
import { OverviewBottomSection } from "./overview/OverviewBottomSection";
import { OverviewLiveContextPanel } from "./overview/OverviewLiveContextPanel";
import { OverviewHeroBanner, OverviewKpiRow } from "./overview/OverviewTopSection";

interface OverviewDashboardProps {
  lang: Lang;
  incidents: IncidentRecord[];
  defaultLocation: string;
  busy: boolean;
  onSubmitIncident: (payload: ComposerSubmitPayload) => void;
  onViewIncident: (id: string) => void;
  onUpdateLocation: (incidentId: string, location: string) => void;
  onApproveAction: (incidentId: string, actionId: string) => void;
  onNavigate?: (nav: NavSection) => void;
}

const RED_FLAG_PATTERN =
  /chest pain|not breathing|unconscious|stroke|severe bleeding|heart attack|cardiac|trapped|fire|smoke|सीने में दर्द|सांस नहीं|बेहोश/i;

export function OverviewDashboard({
  lang,
  incidents,
  defaultLocation,
  busy,
  onSubmitIncident,
  onViewIncident,
  onNavigate,
}: OverviewDashboardProps) {
  const t = T[lang];
  const [text, setText] = useState("");
  const [incidentLocation, setIncidentLocation] = useState(defaultLocation);

  useEffect(() => {
    if (defaultLocation && !incidentLocation) {
      setIncidentLocation(defaultLocation);
    }
  }, [defaultLocation, incidentLocation]);

  const [domain, setDomain] = useState<"medical" | "disaster" | undefined>(undefined);
  const [categoryHint, setCategoryHint] = useState<ComposerSubmitPayload["categoryHint"]>(undefined);
  const [weatherNote, setWeatherNote] = useState("");
  const [trafficNote, setTrafficNote] = useState("");
  const [newsUrl, setNewsUrl] = useState("");
  const [activeExtra, setActiveExtra] = useState<"weather" | "traffic" | "news" | null>(null);
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
  const [consent, setConsent] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState(1);

  // Recent Incidents search & severity filter
  const [tableSearch, setTableSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState<"all" | Priority>("all");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // Live weather, hazard alerts and news for the most relevant place or GPS coordinates.
  const contextPlace =
    defaultLocation ||
    incidents.find((i) => i.location && i.location !== "Not specified")?.location ||
    undefined;
  const parsedCoords = useMemo(() => {
    if (!contextPlace) return undefined;
    const match = contextPlace.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (!match) return undefined;
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : undefined;
  }, [contextPlace]);
  const contextQuery = useLiveContext(parsedCoords ? undefined : contextPlace, parsedCoords);

  const speech = useSpeech(lang, (spoken) => {
    setText((prev) => (prev ? `${prev} ${spoken}` : spoken));
  });

  const metrics = useMemo(() => {
    const active = incidents.length;
    const urgent = incidents.filter((i) => i.priority === "urgent").length;
    const verified = incidents.filter(
      (i) => i.verificationSummary === "Verified" || i.verificationSummary === "Partially verified",
    ).length;
    const pending = incidents.reduce(
      (sum, i) => sum + i.actions.filter((a) => a.status === "recommended" || a.status === "pending_approval").length,
      0,
    );
    return { active, urgent, verified, pending };
  }, [incidents]);

  const hasRedFlag = useMemo(() => RED_FLAG_PATTERN.test(text), [text]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (severityFilter !== "all" && inc.priority !== severityFilter) return false;
      if (!tableSearch.trim()) return true;
      const q = tableSearch.toLowerCase();
      return (
        inc.title.toLowerCase().includes(q) ||
        inc.id.toLowerCase().includes(q) ||
        inc.category.toLowerCase().includes(q)
      );
    });
  }, [incidents, severityFilter, tableSearch]);

  function handleFiles(fileList: FileList | null) {
    if (!fileList) return;
    Array.from(fileList)
      .slice(0, 3 - attachments.length)
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          const base64 = (result.includes(",") ? result.split(",")[1] : result) ?? "";
          const isImage = file.type.startsWith("image/");
          setAttachments((prev) => [
            ...prev.slice(0, 2),
            {
              id: `${file.name}-${Date.now()}`,
              name: file.name,
              mimeType: file.type || "application/octet-stream",
              sizeBytes: file.size,
              dataBase64: base64,
              previewUrl: isImage ? result : undefined,
              kind: isImage ? "image" : "document",
              progress: 100,
            },
          ]);
        };
        reader.readAsDataURL(file);
      });
  }

  function applyScenario(chipId: string) {
    const chip = SCENARIO_CHIPS.find((c) => c.id === chipId);
    if (!chip) return;
    setText(chip.text);
    setIncidentLocation(chip.location);
    setDomain(chip.domain);
    setCategoryHint(chip.category);
    setWeatherNote(chip.weatherNote ?? "");
    setTrafficNote(chip.trafficNote ?? "");
    setNewsUrl("");
    setActiveExtra(null);
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!text.trim()) {
      setError("Please describe the situation or choose a quick scenario.");
      return;
    }
    if (!consent) {
      setError("Please confirm consent before submitting sensitive emergency information.");
      return;
    }
    onSubmitIncident({
      text: text.trim(),
      location: incidentLocation.trim() || defaultLocation,
      domain,
      categoryHint,
      attachments,
      weatherNote: weatherNote.trim() || undefined,
      trafficNote: trafficNote.trim() || undefined,
      newsUrl: newsUrl.trim() || undefined,
    });
    // Start the next incident clean: nothing from this one carries over.
    setText("");
    setIncidentLocation(defaultLocation);
    setDomain(undefined);
    setCategoryHint(undefined);
    setWeatherNote("");
    setTrafficNote("");
    setNewsUrl("");
    setActiveExtra(null);
    setAttachments([]);
    setConsent(false);
  }

  // Group Live Context items into the 4 canonical rows
  const liveItems = contextQuery.data?.items ?? [];
  const weatherItem = liveItems.find((i) => i.type === "weather");
  const trafficItem = liveItems.find((i) => i.type === "traffic");
  const alertItem = liveItems.find((i) => i.type === "alert");
  const safetyItem = liveItems.find((i) => i.type === "safety") ?? liveItems.find((i) => i.type === "news");

  const contextRows = [
    {
      key: "weather",
      title: "Weather",
      icon: CloudRain,
      item: weatherItem,
      fallback: "Local weather observation unavailable.",
    },
    {
      key: "traffic",
      title: "Traffic",
      icon: Navigation,
      item: trafficItem,
      fallback: "Live traffic feed is not connected.",
    },
    {
      key: "alert",
      title: "Emergency Alerts",
      icon: AlertTriangle,
      item: alertItem,
      fallback: "No active official hazard alerts reported.",
    },
    {
      key: "safety",
      title: "Public Safety Updates",
      icon: ShieldCheck,
      item: safetyItem,
      fallback: "Dial 112 (National) or 108 (Ambulance) in emergencies.",
    },
  ];

  return (
    <div className="space-y-6">
      <OverviewHeroBanner />
      <OverviewKpiRow metrics={metrics} onNavigate={onNavigate} />

      {/* MAIN FOCAL ROW: 8-Col Multimodal Composer + 4-Col Live Context */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* SIGNATURE MULTIMODAL INTELLIGENCE COMPOSER */}
        <form onSubmit={handleSubmit} className="xl:col-span-8 lb-card p-5 space-y-4 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>What&apos;s happening?</span>
              </h2>
              <p className="text-xs text-[var(--lb-muted)] mt-0.5">
                Share information in any format. We&apos;ll help turn it into a clear action plan.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BAE6FD] bg-[#E0F7FA]/70 dark:border-[#1B4965] dark:bg-[#0D2B3E] px-3 py-1 text-[11px] font-semibold text-brand">
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span>Combine multiple input sources</span>
            </span>
          </div>

          {/* Main Input Surface with Drag-and-Drop & Inside Mic */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`relative rounded-2xl border p-3.5 transition-colors ${
              dragOver
                ? "border-brand bg-[#E0F7FA]/40 dark:bg-[#0D2B3E]/40"
                : "border-[#BAE6FD] dark:border-[#1B4965] bg-[var(--lb-bg)] focus-within:border-brand"
            }`}
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={speech.listening ? speech.stop : speech.start}
                disabled={!speech.supported}
                aria-label={speech.listening ? "Stop voice recording" : "Start voice recording"}
                title={speech.supported ? "Speak in English or Hindi" : "Voice not supported in this browser"}
                className={`mt-0.5 h-9 w-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  speech.listening
                    ? "bg-critical text-white animate-pulse"
                    : "bg-[#E0F7FA] text-brand hover:bg-[#CCFBF1] dark:bg-[#0D2B3E]"
                }`}
              >
                {speech.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <textarea
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe the situation in your own words, speak in your preferred language, or attach supporting information..."
                className="w-full min-w-0 bg-transparent text-sm leading-relaxed outline-none resize-y min-h-[112px] sm:min-h-[72px] placeholder:text-[var(--lb-muted)]"
              />
            </div>

            {attachments.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-[var(--lb-border)] flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-2.5 py-1.5 text-xs"
                  >
                    {att.previewUrl ? (
                      <img src={att.previewUrl} alt={att.name} className="h-6 w-6 rounded object-cover" />
                    ) : (
                      <FileText className="h-4 w-4 text-brand shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold truncate max-w-[140px]">{att.name}</div>
                      <div className="text-[10px] text-verified font-medium">
                        {att.kind === "image" ? "Image" : "Document"} · Ready
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${att.name}`}
                      onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                      className="p-1 text-[var(--lb-muted)] hover:text-critical"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--lb-muted)]">
              <span className="inline-flex items-center gap-1">
                <Upload className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Drag &amp; drop photos or PDFs here (up to 3)</span>
                <span className="sm:hidden">Attach photos or PDFs (up to 3)</span>
              </span>
              {speech.listening && <span className="font-semibold text-critical">Recording voice…</span>}
            </div>
          </div>

          {/* Deterministic Immediate Red-Flag Guidance */}
          {hasRedFlag && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50/90 dark:border-red-900/60 dark:bg-red-950/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 text-critical font-semibold">
                <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Deterministic Red-Flag Alert: Potential life-safety urgency detected. Dial <strong>112</strong> or <strong>108</strong> immediately while generating your plan.
                </span>
              </div>
            </div>
          )}

          {/* 8 Input Modality Toolbar */}
          <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Input modalities">
            <span
              title="Text input active"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#99F6E4] bg-[#E0F7FA] dark:bg-[#0D2B3E] dark:border-[#1B4965] px-3 py-1.5 text-xs font-semibold text-brand"
            >
              <Type className="h-3.5 w-3.5" />
              <span>Text</span>
            </span>
            <button
              type="button"
              title="Voice dictation (English / Hindi)"
              onClick={speech.listening ? speech.stop : speech.start}
              disabled={!speech.supported}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                speech.listening
                  ? "border-critical bg-red-50 text-critical"
                  : "border-[var(--lb-border)] bg-[var(--lb-card)] hover:border-brand"
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{speech.listening ? "Listening…" : "Voice"}</span>
            </button>
            <button
              type="button"
              title="Capture photo with camera"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 py-1.5 text-xs font-medium hover:border-brand"
            >
              <Camera className="h-3.5 w-3.5 text-[var(--lb-muted)]" />
              <span>Camera</span>
            </button>
            <button
              type="button"
              title="Upload incident photo"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                attachments.some((a) => a.kind === "image")
                  ? "border-[#99F6E4] bg-[#E0F7FA] text-brand"
                  : "border-[var(--lb-border)] bg-[var(--lb-card)] hover:border-brand"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Photo</span>
            </button>
            <button
              type="button"
              title="Upload PDF or medical document"
              onClick={() => pdfInputRef.current?.click()}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                attachments.some((a) => a.kind === "document")
                  ? "border-[#99F6E4] bg-[#E0F7FA] text-brand"
                  : "border-[var(--lb-border)] bg-[var(--lb-card)] hover:border-brand"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>PDF / Docs</span>
            </button>
            <button
              type="button"
              title="Attach weather observation"
              onClick={() => setActiveExtra((v) => (v === "weather" ? null : "weather"))}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                activeExtra === "weather" || weatherNote
                  ? "border-[#99F6E4] bg-[#E0F7FA] text-brand"
                  : "border-[var(--lb-border)] bg-[var(--lb-card)] hover:border-brand"
              }`}
            >
              <CloudRain className="h-3.5 w-3.5" />
              <span>Weather</span>
            </button>
            <button
              type="button"
              title="Attach traffic or road condition note"
              onClick={() => setActiveExtra((v) => (v === "traffic" ? null : "traffic"))}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                activeExtra === "traffic" || trafficNote
                  ? "border-[#99F6E4] bg-[#E0F7FA] text-brand"
                  : "border-[var(--lb-border)] bg-[var(--lb-card)] hover:border-brand"
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Traffic</span>
            </button>
            <button
              type="button"
              title="Attach official alert or news URL"
              onClick={() => setActiveExtra((v) => (v === "news" ? null : "news"))}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                activeExtra === "news" || newsUrl
                  ? "border-[#99F6E4] bg-[#E0F7FA] text-brand"
                  : "border-[var(--lb-border)] bg-[var(--lb-card)] hover:border-brand"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>News Link</span>
            </button>
          </div>

          <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={(e) => handleFiles(e.target.files)} className="hidden" aria-hidden="true" tabIndex={-1} />
          <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={(e) => handleFiles(e.target.files)} className="hidden" aria-hidden="true" tabIndex={-1} />
          <input ref={pdfInputRef} type="file" accept=".pdf" multiple onChange={(e) => handleFiles(e.target.files)} className="hidden" aria-hidden="true" tabIndex={-1} />

          {activeExtra === "weather" && (
            <input
              type="text"
              value={weatherNote}
              onChange={(e) => setWeatherNote(e.target.value)}
              placeholder="Add weather observation (e.g. Heavy rain, 4ft waterlogging)"
              className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
            />
          )}
          {activeExtra === "traffic" && (
            <input
              type="text"
              value={trafficNote}
              onChange={(e) => setTrafficNote(e.target.value)}
              placeholder="Add traffic/road note (e.g. Flyover blocked)"
              className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
            />
          )}
          {activeExtra === "news" && (
            <input
              type="url"
              value={newsUrl}
              onChange={(e) => setNewsUrl(e.target.value)}
              placeholder="Paste official alert or news URL…"
              className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
            />
          )}

          {/* Quick Scenarios */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--lb-muted)] mr-1">Quick Scenarios:</span>
            {SCENARIO_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => applyScenario(chip.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-1 text-[11px] font-medium hover:border-brand hover:text-brand transition-colors"
              >
                {chip.id === "medical" && <HeartPulse className="h-3 w-3 text-critical" />}
                {chip.id === "road" && <Navigation className="h-3 w-3 text-brand" />}
                {chip.id === "flood" && <Waves className="h-3 w-3 text-teal" />}
                {chip.id === "fire" && <Flame className="h-3 w-3 text-warning" />}
                {chip.id === "public" && <AlertTriangle className="h-3 w-3 text-brand" />}
                <span>{lang === "hi" ? chip.labelHi : chip.label}</span>
              </button>
            ))}
          </div>

          {/* Location + Explicit Consent Section */}
          <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 py-1.5 focus-within:border-brand">
              <MapPin className="h-3.5 w-3.5 text-teal shrink-0" />
              <input
                type="text"
                value={incidentLocation}
                onChange={(e) => setIncidentLocation(e.target.value)}
                placeholder={defaultLocation || "Incident location (optional)"}
                className="bg-transparent text-xs outline-none w-44 sm:w-52"
              />
              {defaultLocation && incidentLocation !== defaultLocation && (
                <button
                  type="button"
                  onClick={() => setIncidentLocation(defaultLocation)}
                  className="text-[11px] font-semibold text-brand hover:underline shrink-0"
                >
                  Use GPS
                </button>
              )}
            </div>

            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--lb-text)]">
                <Shield className="h-3.5 w-3.5 text-brand shrink-0" aria-hidden="true" />
                <span>Your information stays under your control.</span>
              </div>
              <label className="inline-flex items-start gap-2 text-[11px] text-[var(--lb-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>{t.consentLabel}</span>
              </label>
            </div>
          </div>

          {error && <p className="text-xs font-medium text-critical">{error}</p>}

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-w-[240px] inline-flex items-center justify-center gap-2 rounded-full lb-gradient-primary px-6 py-3 text-sm font-bold text-white shadow-card hover:opacity-95 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>{busy ? t.analyzing : "Analyze & Generate Action Plan"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="inline-flex items-center gap-1 text-xs text-[var(--lb-muted)]">
              <span>Powered by</span>
              <span className="font-bold text-[var(--lb-text)]">Gemini</span>
              <Sparkles className="h-3.5 w-3.5 text-brand" />
            </div>
          </div>
        </form>

        <OverviewLiveContextPanel
          placeName={contextQuery.data?.place.name}
          dataUpdatedAt={contextQuery.dataUpdatedAt}
          isLoading={contextQuery.isLoading}
          isFetching={contextQuery.isFetching}
          isError={contextQuery.isError}
          hasData={Boolean(contextQuery.data)}
          rows={contextRows}
          onRefetch={() => void contextQuery.refetch()}
        />
      </div>

      <OverviewBottomSection
        incidents={incidents}
        filteredIncidents={filteredIncidents}
        defaultLocation={defaultLocation}
        tableSearch={tableSearch}
        onTableSearchChange={setTableSearch}
        severityFilter={severityFilter}
        onCycleSeverity={() =>
          setSeverityFilter((f) =>
            f === "all" ? "urgent" : f === "urgent" ? "high" : f === "high" ? "routine" : "all",
          )
        }
        mapZoom={mapZoom}
        onZoomIn={() => setMapZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
        onZoomOut={() => setMapZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
        onViewIncident={onViewIncident}
        onLoadSampleScenario={() => applyScenario("medical")}
        onNavigate={onNavigate}
      />
    </div>
  );
}
