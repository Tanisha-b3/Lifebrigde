import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Camera,
  CloudRain,
  Eye,
  FileText,
  Filter,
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
  RefreshCw,
  Search,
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
import { DataStatusPill, PriorityBadge, VerificationBadge } from "./StatusBadges";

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
  const [severityFilter, setSeverityFilter] = useState<"all" | "urgent" | "high" | "routine">("all");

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
    if (chip.weatherNote) setWeatherNote(chip.weatherNote);
    if (chip.trafficNote) setTrafficNote(chip.trafficNote);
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
      {/* CINEMATIC DARK NAVY & TEAL HERO BANNER (~210px on desktop) */}
      <section className="relative overflow-hidden rounded-2xl border border-[#13354D] bg-[#081C2C] text-white lg:min-h-[212px] flex items-center shadow-card">
        {/* Blended Right-Side Responder Imagery */}
        <div aria-hidden="true" className="hidden md:block absolute inset-y-0 right-0 w-[52%]">
          <img
            src="/hero-responders.jpg"
            alt=""
            className="h-full w-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#081C2C] via-[#081C2C]/75 to-[#081C2C]/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#081C2C]/80 via-transparent to-[#081C2C]/40" />
        </div>

        {/* Flowing Teal Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-[#0D9488]/25 blur-[90px]"
        />

        <div className="relative z-10 w-full px-5 py-5 lg:px-7 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2DD4BF]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GEMINI-POWERED EMERGENCY INTELLIGENCE</span>
            </div>
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight leading-tight text-white">
              Intelligence that turns information{" "}
              <span className="text-[#2DD4BF]">into action.</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
              Describe, speak, upload or connect real-world information. LifeBridge AI analyzes, verifies and helps you take the right action — fast.
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[11px] font-semibold text-[#E0F7FA]">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
                Multimodal Intelligence
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
                Evidence-Backed Insights
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
                Human-Controlled Actions
              </span>
            </div>
          </div>

          <div className="hidden lg:flex lg:col-span-5 flex-col items-end justify-between gap-3">
            <svg aria-hidden="true" viewBox="0 0 260 36" className="w-56 h-8 opacity-90" fill="none">
              <path
                d="M0 18 H60 L72 18 L80 6 L88 30 L96 12 L104 18 H155 L166 18 L174 5 L182 31 L190 11 L198 18 H260"
                stroke="#2DD4BF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="lb-ecg-animate"
              />
            </svg>
            <div className="rounded-xl border border-[#2DD4BF]/35 bg-[#05131F]/85 backdrop-blur-md px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#E0F7FA] shadow-subtle">
              <span className="text-[#94A3B8]">Input</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
              <span className="text-[#2DD4BF]">Intelligence</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
              <span className="text-white">Action</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 COMPACT KPI METRIC CARDS */}
      <section aria-label="Operational metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate?.("history")}
          className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
        >
          <div>
            <div className="text-xs font-semibold text-[var(--lb-muted)]">Active Incidents</div>
            <div className="text-2xl font-extrabold tabular-nums mt-1 text-[var(--lb-text)]">{metrics.active}</div>
            <div className="text-[11px] text-[var(--lb-muted)] mt-1">
              {metrics.active === 0 ? "No active cases" : "Tracked in workspace"}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Activity className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.("history")}
          className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
        >
          <div>
            <div className="text-xs font-semibold text-[var(--lb-muted)]">Urgent Incidents</div>
            <div className={`text-2xl font-extrabold tabular-nums mt-1 ${metrics.urgent > 0 ? "text-critical" : "text-[var(--lb-text)]"}`}>
              {metrics.urgent}
            </div>
            <div className="text-[11px] text-[var(--lb-muted)] mt-1">
              {metrics.urgent > 0 ? "Immediate triage required" : "No urgent escalations"}
            </div>
          </div>
          <div
            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
              metrics.urgent > 0
                ? "bg-red-50 text-critical dark:bg-red-950/50"
                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.("verification")}
          className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
        >
          <div>
            <div className="text-xs font-semibold text-[var(--lb-muted)]">Verified Reports</div>
            <div className="text-2xl font-extrabold tabular-nums mt-1 text-[var(--lb-text)]">{metrics.verified}</div>
            <div className="text-[11px] text-[var(--lb-muted)] mt-1">
              {metrics.verified > 0 ? "Cross-checked sources" : "Awaiting official match"}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-emerald-50 text-verified dark:bg-emerald-950/50 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.("action-center")}
          className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
        >
          <div>
            <div className="text-xs font-semibold text-[var(--lb-muted)]">Pending Actions</div>
            <div className="text-2xl font-extrabold tabular-nums mt-1 text-[var(--lb-text)]">{metrics.pending}</div>
            <div className="text-[11px] text-[var(--lb-muted)] mt-1">
              {metrics.pending > 0 ? "Awaiting human approval" : "All actions reviewed"}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-amber-50 text-warning dark:bg-amber-950/50 flex items-center justify-center shrink-0">
            <Layers className="h-4 w-4" />
          </div>
        </button>
      </section>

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
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe the situation in your own words, speak in your preferred language, or attach supporting information..."
                className="w-full bg-transparent text-sm outline-none resize-y min-h-[72px] placeholder:text-[var(--lb-muted)]"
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
                <span>Drag &amp; drop photos or PDFs here (up to 3)</span>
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

        {/* RIGHT LIVE CONTEXT PANEL (4 Cols) */}
        <aside className="xl:col-span-4 lb-card p-5 space-y-3 shadow-subtle">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-brand" />
                <span>Live Context</span>
              </h2>
              <p className="text-[11px] text-[var(--lb-muted)] mt-0.5">
                Real-world intelligence around your location.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void contextQuery.refetch()}
              disabled={contextQuery.isFetching}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] px-2.5 py-1 text-[11px] font-semibold text-brand hover:border-brand disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${contextQuery.isFetching ? "animate-spin" : ""}`} />
              <span>{contextQuery.isFetching ? "Syncing" : "Refresh"}</span>
            </button>
          </div>

          <div className="text-[11px] text-[var(--lb-muted)] flex items-center justify-between border-b border-[var(--lb-border)] pb-2">
            <span>{contextQuery.data ? contextQuery.data.place.name : "Location context"}</span>
            <span>
              {contextQuery.dataUpdatedAt > 0
                ? `Updated ${new Date(contextQuery.dataUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : contextQuery.isError
                  ? "Unavailable"
                  : "Syncing…"}
            </span>
          </div>

          {contextQuery.isLoading ? (
            <div className="divide-y divide-[var(--lb-border)]">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="py-3 flex items-center gap-3 animate-pulse">
                  <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-slate-700 shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700" />
                    <div className="h-2.5 w-44 rounded bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>
              ))}
            </div>
          ) : contextQuery.isError ? (
            <div role="status" className="rounded-xl border border-dashed border-[var(--lb-border)] p-4 text-xs text-[var(--lb-muted)] space-y-2.5">
              <p>Live context could not be loaded. Emergency numbers still work: 112, 108.</p>
              <button
                type="button"
                onClick={() => void contextQuery.refetch()}
                className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
              >
                Retry Live Context
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--lb-border)]">
              {contextRows.map((row) => {
                const Icon = row.icon;
                const item = row.item;
                return (
                  <div key={row.key} className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-lg bg-[var(--lb-bg)] border border-[var(--lb-border)] flex items-center justify-center shrink-0 text-brand">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--lb-text)]">{row.title}</div>
                        <p className="text-[11px] text-[var(--lb-muted)] line-clamp-2 mt-0.5">
                          {item ? item.detail : row.fallback}
                        </p>
                        {item?.source && (
                          <div className="text-[10px] text-[var(--lb-muted)] mt-0.5 truncate">
                            Source: {item.source}
                          </div>
                        )}
                      </div>
                    </div>
                    <DataStatusPill status={item?.status ?? "unavailable"} />
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM ROW: 8-Col Recent Incidents Table + 4-Col Incident Map */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Recent Incidents Table */}
        <section className="xl:col-span-8 lb-card p-5 space-y-3 shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">Recent Incidents</h2>
              <p className="text-[11px] text-[var(--lb-muted)]">
                Monitor reported incidents and their response progress.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--lb-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Search incidents…"
                  aria-label="Search recent incidents"
                  className="rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] pl-7 pr-2.5 py-1 text-xs w-40 focus:border-brand outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setSeverityFilter((f) =>
                    f === "all" ? "urgent" : f === "urgent" ? "high" : f === "high" ? "routine" : "all",
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] px-2.5 py-1 text-xs font-medium hover:border-brand capitalize"
                title="Cycle severity filter"
              >
                <Filter className="h-3 w-3 text-brand" />
                <span>{severityFilter === "all" ? "All Severities" : severityFilter}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.("history")}
                className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1 ml-1"
              >
                <span>View All</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {filteredIncidents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#BAE6FD] dark:border-[#13354D] bg-[#F8FAFC] dark:bg-[#05131F]/60 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-left">
                <div className="h-10 w-10 rounded-xl bg-[#E0F7FA] dark:bg-[#0D2B3E] text-brand flex items-center justify-center shrink-0">
                  <Activity className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--lb-text)]">
                    {incidents.length === 0 ? "No incidents tracked yet" : "No matching incidents"}
                  </div>
                  <p className="text-[11px] text-[var(--lb-muted)] mt-0.5">
                    {incidents.length === 0
                      ? "Describe an emergency above or load a quick scenario to test real-time triage and verification."
                      : "Try clearing the search or severity filter."}
                  </p>
                </div>
              </div>
              {incidents.length === 0 && (
                <button
                  type="button"
                  onClick={() => applyScenario("medical")}
                  className="shrink-0 rounded-xl border border-[#99F6E4] bg-[#E0F7FA] dark:bg-[#0D2B3E] dark:border-[#1B4965] px-3.5 py-2 text-xs font-semibold text-brand hover:opacity-90 transition-opacity"
                >
                  Load Sample Scenario
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--lb-border)] text-[var(--lb-muted)]">
                    <th className="py-2 pr-3 font-semibold">Incident</th>
                    <th className="py-2 pr-3 font-semibold">Category</th>
                    <th className="py-2 pr-3 font-semibold">Severity</th>
                    <th className="py-2 pr-3 font-semibold">Verification</th>
                    <th className="py-2 pr-3 font-semibold">Action Status</th>
                    <th className="py-2 pr-3 font-semibold">Created</th>
                    <th className="py-2 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--lb-border)]">
                  {filteredIncidents.slice(0, 5).map((inc) => (
                    <tr
                      key={inc.id}
                      tabIndex={0}
                      onClick={() => onViewIncident(inc.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onViewIncident(inc.id);
                        }
                      }}
                      className="hover:bg-[#E0F7FA]/35 dark:hover:bg-[#0D2B3E]/40 cursor-pointer transition-colors focus:outline-none focus:bg-[#E0F7FA]/45"
                    >
                      <td className="py-2.5 pr-3 max-w-[240px]">
                        <div className="font-semibold text-[var(--lb-text)] truncate">{inc.title}</div>
                        <div className="font-mono text-[10px] text-[var(--lb-muted)]">{inc.id}</div>
                      </td>
                      <td className="py-2.5 pr-3 capitalize whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {inc.category === "medical" ? (
                            <HeartPulse className="h-3.5 w-3.5 text-critical" />
                          ) : inc.category === "fire" ? (
                            <Flame className="h-3.5 w-3.5 text-warning" />
                          ) : (
                            <Activity className="h-3.5 w-3.5 text-brand" />
                          )}
                          <span>{inc.category.replace("_", " ")}</span>
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <PriorityBadge priority={inc.priority} />
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <VerificationBadge status={inc.verificationSummary} />
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className="inline-block whitespace-nowrap rounded-full bg-[#E0F7FA] dark:bg-[#0D2B3E] px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                          {inc.actionStatusSummary}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-[var(--lb-muted)] whitespace-nowrap tabular-nums">
                        {new Date(inc.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewIncident(inc.id);
                          }}
                          aria-label={`View ${inc.id}`}
                          className="p-1.5 rounded-lg hover:bg-teal-50 text-brand"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Incident Map Card — Midnight Navy Tactical Grid (4 Cols) */}
        <section className="xl:col-span-4 lb-card p-5 space-y-3 shadow-subtle">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-brand" />
              <span>Incident Map</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate?.("disaster")}
              className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1"
            >
              <span>View Map</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="relative h-52 rounded-2xl border border-[#13354D] bg-[#081C2C] overflow-hidden flex items-center justify-center">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              style={{ transform: `scale(${mapZoom})`, transition: "transform 200ms ease" }}
              className="absolute inset-0 w-full h-full opacity-55"
            >
              <defs>
                <pattern id="ov-grid" width="12" height="12" patternUnits="userSpaceOnUse">
                  <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#2DD4BF" strokeOpacity="0.22" strokeWidth="0.3" />
                </pattern>
              </defs>
              <rect width="100" height="100" fill="url(#ov-grid)" />
              <circle cx="50" cy="50" r="22" fill="none" stroke="#2DD4BF" strokeOpacity="0.25" strokeWidth="0.4" strokeDasharray="2,2" />
              <circle cx="50" cy="50" r="38" fill="none" stroke="#2DD4BF" strokeOpacity="0.16" strokeWidth="0.35" />
              <path d="M 8 84 Q 48 48 92 18" fill="none" stroke="#2DD4BF" strokeOpacity="0.35" strokeWidth="0.9" strokeDasharray="2,1.5" />
              <path d="M 16 18 Q 52 54 84 82" fill="none" stroke="#94A3B8" strokeOpacity="0.35" strokeWidth="0.7" />
            </svg>

            {defaultLocation && (
              <div className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-lg border border-[#1B4965] bg-[#05131F]/85 px-2 py-1 text-[10px] font-mono text-[#E0F7FA]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
                <span className="truncate max-w-[160px]">{defaultLocation}</span>
              </div>
            )}

            <div className="absolute bottom-2.5 right-2.5 z-10 flex flex-col rounded-lg border border-[#1B4965] bg-[#05131F]/90 text-[#E0F7FA] shadow-subtle overflow-hidden text-xs font-bold">
              <button
                type="button"
                aria-label="Zoom in map"
                onClick={() => setMapZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
                className="px-2.5 py-1 hover:bg-[#0D2B3E] transition-colors"
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out map"
                onClick={() => setMapZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                className="px-2.5 py-1 border-t border-[#1B4965] hover:bg-[#0D2B3E] transition-colors"
              >
                -
              </button>
            </div>

            {incidents.length === 0 ? (
              <div className="relative z-10 text-center px-4">
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#1B4965] bg-[#05131F]/85 px-3 py-2 text-[11px] text-[#CBD5E1]">
                  <MapPin className="h-3.5 w-3.5 text-[#2DD4BF] shrink-0" />
                  <span>Map pins appear when incidents include location data.</span>
                </div>
              </div>
            ) : (
              incidents.slice(0, 4).map((inc, idx) => (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => onViewIncident(inc.id)}
                  style={{ left: `${25 + idx * 18}%`, top: `${35 + (idx % 2) * 28}%` }}
                  title={`${inc.id}: ${inc.location}`}
                  className={`absolute z-10 h-7 w-7 rounded-full text-white flex items-center justify-center shadow-[0_0_16px_rgba(45,212,191,0.4)] border-2 border-[#E0F7FA] ${
                    inc.priority === "urgent" ? "bg-critical" : "bg-warning"
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
