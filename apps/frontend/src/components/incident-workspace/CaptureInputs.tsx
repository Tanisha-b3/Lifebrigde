import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudRain,
  Eye,
  FileText,
  Flame,
  HeartPulse,
  Image as ImageIcon,
  Link2,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  Paperclip,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  UploadCloud,
  Waves,
  X,
} from "lucide-react";
export interface ComposerAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  previewUrl?: string;
  kind: "image" | "document";
  progress: number;
}

export interface ComposerSubmitPayload {
  text: string;
  location: string;
  domain?: "medical" | "disaster";
  categoryHint?: "medical" | "disaster" | "road_safety" | "fire" | "public_safety";
  attachments: ComposerAttachment[];
  weatherNote?: string;
  trafficNote?: string;
  newsUrl?: string;
  audioTranscript?: string;
}

/* ── 6. Quick-Start Scenario Tile ─────────────────────────────────────────── */
export function ScenarioTile({
  id,
  label,
  selected,
  onSelect,
}: {
  id: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const tone =
    id === "medical"
      ? {
          icon: HeartPulse,
          base: "bg-rose-50/70 border-rose-200/80 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900/50 dark:text-rose-200",
          active: "ring-2 ring-critical border-critical",
          iconColor: "text-critical",
        }
      : id === "road"
        ? {
            icon: Navigation,
            base: "bg-amber-50/70 border-amber-200/80 text-amber-900 dark:bg-amber-950/30 dark:border-amber-900/50 dark:text-amber-200",
            active: "ring-2 ring-warning border-warning",
            iconColor: "text-warning",
          }
        : id === "flood"
          ? {
              icon: Waves,
              base: "bg-[#E0F7FA]/80 border-[#BAE6FD] text-[#081C2C] dark:bg-[#0D2B3E] dark:border-[#1B4965] dark:text-[#E0F7FA]",
              active: "ring-2 ring-brand border-brand",
              iconColor: "text-brand",
            }
          : id === "fire"
            ? {
                icon: Flame,
                base: "bg-orange-50/70 border-orange-200/80 text-orange-900 dark:bg-orange-950/30 dark:border-orange-900/50 dark:text-orange-200",
                active: "ring-2 ring-warning border-warning",
                iconColor: "text-warning",
              }
            : {
                icon: AlertTriangle,
                base: "bg-slate-50 border-[var(--lb-border)] text-[var(--lb-text)] dark:bg-slate-800/50",
                active: "ring-2 ring-brand border-brand",
                iconColor: "text-brand",
              };

  const Icon = tone.icon;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`rounded-xl border px-3 py-2.5 text-left flex items-center gap-2.5 transition-all ${tone.base} ${
        selected ? tone.active : "hover:opacity-90"
      }`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${tone.iconColor}`} aria-hidden="true" />
      <div className="min-w-0">
        <div className="text-xs font-bold truncate">{label}</div>
        <div className="text-[10px] opacity-75">Demo sample</div>
      </div>
    </button>
  );
}

/* ── 7. Voice Recorder & Incident Composer ────────────────────────────────── */
export function VoiceRecorder({
  listening,
  supported,
  permissionError,
  onStart,
  onStop,
  onClearVoice,
  hasTranscript,
}: {
  listening: boolean;
  supported: boolean;
  permissionError?: string | null;
  onStart: () => void;
  onStop: () => void;
  onClearVoice?: () => void;
  hasTranscript?: boolean;
}) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!listening) {
      setSeconds(0);
      return;
    }
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [listening]);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={listening ? onStop : onStart}
        disabled={!supported}
        aria-label={listening ? "Stop voice recording" : "Start voice recording"}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
          listening
            ? "bg-critical text-white"
            : "bg-[#E0F7FA] text-brand hover:bg-[#CCFBF1] dark:bg-[#0D2B3E]"
        }`}
      >
        {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        <span>{listening ? `Stop (${mm}:${ss})` : supported ? "Voice" : "Voice unavailable"}</span>
      </button>

      {listening && (
        <span className="inline-flex items-center gap-1 text-[11px] text-critical font-semibold" aria-live="polite">
          <span className="h-2 w-2 rounded-full bg-critical animate-ping" />
          <span>Listening…</span>
        </span>
      )}

      {!listening && hasTranscript && onClearVoice && (
        <button
          type="button"
          onClick={onClearVoice}
          className="text-[11px] text-[var(--lb-muted)] hover:text-critical underline"
        >
          Clear transcript
        </button>
      )}

      {permissionError && (
        <span role="status" className="text-[11px] text-warning">
          {permissionError}
        </span>
      )}
    </div>
  );
}

export function IncidentComposer({
  text,
  onChange,
  listening,
  speechSupported,
  onStartSpeech,
  onStopSpeech,
  onAttachClick,
  onPhotoClick,
  error,
}: {
  text: string;
  onChange: (val: string) => void;
  listening: boolean;
  speechSupported: boolean;
  onStartSpeech: () => void;
  onStopSpeech: () => void;
  onAttachClick: () => void;
  onPhotoClick: () => void;
  error?: string | null;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="incident-situation-input" className="text-xs font-bold text-[var(--lb-text)]">
          What&apos;s the situation? <span className="text-critical">*</span>
        </label>
        <span className="text-[11px] font-mono text-[var(--lb-muted)]">{text.length} / 5000</span>
      </div>

      <div className="rounded-2xl border border-[#BAE6FD] dark:border-[#1B4965] bg-[var(--lb-bg)] p-3.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 transition-all space-y-2.5">
        <textarea
          id="incident-situation-input"
          rows={4}
          maxLength={5000}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Describe what happened, who is affected, and any immediate concerns. You can type, speak or attach supporting information."
          className="w-full bg-transparent text-sm outline-none resize-y min-h-[96px] placeholder:text-[var(--lb-muted)]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--lb-border)]">
          <VoiceRecorder
            listening={listening}
            supported={speechSupported}
            onStart={onStartSpeech}
            onStop={onStopSpeech}
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPhotoClick}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-card)] px-2.5 py-1 text-[11px] font-medium hover:border-brand"
            >
              <ImageIcon className="h-3.5 w-3.5 text-brand" />
              <span>Photo</span>
            </button>
            <button
              type="button"
              onClick={onAttachClick}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-card)] px-2.5 py-1 text-[11px] font-medium hover:border-brand"
            >
              <Paperclip className="h-3.5 w-3.5 text-brand" />
              <span>Attach</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-critical">
          {error}
        </p>
      )}
    </div>
  );
}

/* ── 8. Incident Classification Selector ──────────────────────────────────── */
const CATEGORIES: {
  id: NonNullable<ComposerSubmitPayload["categoryHint"]>;
  label: string;
  domain: "medical" | "disaster";
  icon: typeof HeartPulse;
}[] = [
  { id: "medical", label: "Medical Emergency", domain: "medical", icon: HeartPulse },
  { id: "road_safety", label: "Road Accident", domain: "medical", icon: Navigation },
  { id: "disaster", label: "Flood / Disaster", domain: "disaster", icon: Waves },
  { id: "fire", label: "Fire / Smoke", domain: "disaster", icon: Flame },
  { id: "public_safety", label: "Public Safety", domain: "disaster", icon: AlertTriangle },
];

export function IncidentTypeSelector({
  value,
  suggested,
  onChange,
}: {
  value: ComposerSubmitPayload["categoryHint"];
  suggested?: ComposerSubmitPayload["categoryHint"];
  onChange: (cat: NonNullable<ComposerSubmitPayload["categoryHint"]>, domain: "medical" | "disaster") => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="incident-category-select" className="text-xs font-bold text-[var(--lb-text)]">
          Incident category
        </label>
        {suggested && suggested !== value && (
          <button
            type="button"
            onClick={() => {
              const found = CATEGORIES.find((c) => c.id === suggested);
              if (found) onChange(found.id, found.domain);
            }}
            className="text-[10px] font-semibold text-brand hover:underline"
          >
            Suggested: {CATEGORIES.find((c) => c.id === suggested)?.label}
          </button>
        )}
      </div>

      <select
        id="incident-category-select"
        value={value ?? "medical"}
        onChange={(e) => {
          const next = CATEGORIES.find((c) => c.id === e.target.value);
          if (next) onChange(next.id, next.domain);
        }}
        className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs font-semibold focus:border-brand outline-none"
      >
        {CATEGORIES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* ── 9. Location Intelligence Input ───────────────────────────────────────── */
export function LocationInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const [status, setStatus] = useState<"idle" | "locating" | "granted" | "denied">("idle");
  const [accuracyM, setAccuracyM] = useState<number | null>(null);

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setStatus("denied");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lon = pos.coords.longitude.toFixed(4);
        const acc = Math.round(pos.coords.accuracy);
        setAccuracyM(acc);
        setStatus("granted");
        onChange(`${lat}, ${lon} (±${acc} m)`);
      },
      () => setStatus("denied"),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="incident-location-input" className="text-xs font-bold text-[var(--lb-text)]">
          Incident location
        </label>
        <div className="flex items-center gap-2">
          {accuracyM != null && (
            <span className="text-[10px] font-mono text-verified">±{accuracyM} m</span>
          )}
          <button
            type="button"
            onClick={useMyLocation}
            disabled={status === "locating"}
            className="text-[11px] font-semibold text-brand hover:underline"
          >
            {status === "locating" ? "Locating…" : "Use my location"}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 focus-within:border-brand">
        <MapPin className="h-3.5 w-3.5 text-brand shrink-0" aria-hidden="true" />
        <input
          id="incident-location-input"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Neighborhood, landmark, or address"
          className="w-full bg-transparent text-xs outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              setAccuracyM(null);
            }}
            aria-label="Clear location"
            className="text-[var(--lb-muted)] hover:text-critical"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {status === "denied" && (
        <p className="text-[10px] text-warning">Location permission denied. Enter location manually.</p>
      )}
    </div>
  );
}

/* ── 10. Evidence Dropzone & Attachment Card ──────────────────────────────── */
export function EvidenceAttachmentCard({
  attachment,
  onRemove,
}: {
  attachment: ComposerAttachment;
  onRemove: () => void;
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const sizeKb = Math.max(1, Math.round(attachment.sizeBytes / 1024));

  return (
    <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {attachment.previewUrl ? (
            <img src={attachment.previewUrl} alt={attachment.name} className="h-9 w-9 rounded-lg object-cover shrink-0" />
          ) : (
            <div className="h-9 w-9 rounded-lg bg-[#E0F7FA] dark:bg-[#0D2B3E] text-brand flex items-center justify-center shrink-0">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">{attachment.name}</div>
            <div className="flex items-center gap-2 text-[10px] text-[var(--lb-muted)]">
              <span>{sizeKb} KB</span>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5 text-verified font-semibold">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Validated ({attachment.progress}%)
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {attachment.previewUrl && (
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              aria-label="Preview attachment"
              className="p-1.5 rounded-lg hover:bg-[var(--lb-card)] text-brand"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${attachment.name}`}
            className="p-1.5 rounded-lg hover:bg-red-50 text-[var(--lb-muted)] hover:text-critical"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {previewOpen && attachment.previewUrl && (
        <img src={attachment.previewUrl} alt={attachment.name} className="w-full max-h-40 object-contain rounded-lg bg-black/5" />
      )}
    </div>
  );
}

export function EvidenceDropzone({
  attachments,
  fileError,
  onFilesSelected,
  onRemove,
  onBrowseFiles,
}: {
  attachments: ComposerAttachment[];
  fileError?: string | null;
  onFilesSelected: (files: FileList | null) => void;
  onRemove: (id: string) => void;
  onBrowseFiles: () => void;
}) {
  const [over, setOver] = useState(false);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold text-[var(--lb-text)]">Supporting evidence</div>
        <span className="text-[11px] font-mono text-[var(--lb-muted)]">
          Optional · {attachments.length} / 3 files
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onFilesSelected(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
          over
            ? "border-brand bg-[#E0F7FA]/60 dark:bg-[#0D2B3E]/60"
            : "border-[#99F6E4] dark:border-[#1B4965] bg-[#E0F7FA]/25 dark:bg-[#0D2B3E]/25"
        }`}
      >
        <UploadCloud className="h-7 w-7 text-brand mx-auto mb-1.5" aria-hidden="true" />
        <p className="text-xs font-semibold text-[var(--lb-text)]">
          Drag &amp; drop photos, PDFs, or audio files here
        </p>
        <p className="text-[11px] text-[var(--lb-muted)] mt-0.5">
          Supports JPG, PNG, WebP, PDF, MP3/WAV (max 10 MB each)
        </p>
        <button
          type="button"
          onClick={onBrowseFiles}
          disabled={attachments.length >= 3}
          className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3.5 py-1.5 text-xs font-semibold hover:border-brand disabled:opacity-45"
        >
          <Paperclip className="h-3.5 w-3.5 text-brand" />
          <span>Choose Files</span>
        </button>
      </div>

      {fileError && (
        <p role="alert" className="text-xs font-medium text-critical">
          {fileError}
        </p>
      )}

      {attachments.length > 0 && (
        <div className="space-y-2">
          {attachments.map((att) => (
            <EvidenceAttachmentCard
              key={att.id}
              attachment={att}
              onRemove={() => onRemove(att.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ── 11. Contextual Enrichment Toolbar ────────────────────────────────────── */
export function ContextEnrichmentToolbar({
  activeExtra,
  onToggleExtra,
  onCameraClick,
  weatherNote,
  onWeatherChange,
  trafficNote,
  onTrafficChange,
  newsUrl,
  onNewsChange,
}: {
  activeExtra: "weather" | "traffic" | "news" | null;
  onToggleExtra: (extra: "weather" | "traffic" | "news") => void;
  onCameraClick: () => void;
  weatherNote: string;
  onWeatherChange: (v: string) => void;
  trafficNote: string;
  onTrafficChange: (v: string) => void;
  newsUrl: string;
  onNewsChange: (v: string) => void;
}) {
  const tiles = [
    { id: "camera" as const, title: "Camera", desc: "Capture supporting evidence", icon: Camera, active: false, status: "Ready" },
    { id: "weather" as const, title: "Weather", desc: "Attach weather context", icon: CloudRain, active: activeExtra === "weather" || Boolean(weatherNote), status: weatherNote ? "Added" : "Optional" },
    { id: "traffic" as const, title: "Traffic", desc: "Road conditions", icon: Navigation, active: activeExtra === "traffic" || Boolean(trafficNote), status: "Not connected" },
    { id: "news" as const, title: "News Link", desc: "Add an external report", icon: Link2, active: activeExtra === "news" || Boolean(newsUrl), status: newsUrl ? "Added" : "Optional" },
  ];

  return (
    <div className="space-y-2.5">
      <div>
        <div className="text-xs font-bold text-[var(--lb-text)]">Enrich your incident</div>
        <div className="text-[11px] text-[var(--lb-muted)]">Add real-world context for better-informed analysis.</div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => (tile.id === "camera" ? onCameraClick() : onToggleExtra(tile.id))}
              className={`rounded-xl border p-2.5 text-left transition-colors space-y-1 ${
                tile.active
                  ? "border-brand bg-[#E0F7FA]/60 dark:bg-[#0D2B3E]"
                  : "border-[var(--lb-border)] bg-[var(--lb-bg)] hover:border-brand"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <Icon className={`h-4 w-4 ${tile.active ? "text-brand" : "text-[var(--lb-muted)]"}`} aria-hidden="true" />
                <span className="text-[10px] font-semibold text-[var(--lb-muted)]">{tile.status}</span>
              </div>
              <div className="text-xs font-bold">{tile.title}</div>
              <div className="text-[10px] text-[var(--lb-muted)] truncate">{tile.desc}</div>
            </button>
          );
        })}
      </div>

      {activeExtra === "weather" && (
        <input
          type="text"
          value={weatherNote}
          onChange={(e) => onWeatherChange(e.target.value)}
          placeholder="Add weather observation (e.g. Heavy rain, 4ft waterlogging)"
          className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
        />
      )}
      {activeExtra === "traffic" && (
        <div className="space-y-1.5">
          <p className="text-[11px] text-[var(--lb-muted)]">
            Live traffic provider is not connected. You can still enter observed road conditions manually:
          </p>
          <input
            type="text"
            value={trafficNote}
            onChange={(e) => onTrafficChange(e.target.value)}
            placeholder="Manual road condition note (e.g. Flyover blocked)"
            className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
          />
        </div>
      )}
      {activeExtra === "news" && (
        <input
          type="url"
          value={newsUrl}
          onChange={(e) => onNewsChange(e.target.value)}
          placeholder="Paste official alert or news URL…"
          className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
        />
      )}
    </div>
  );
}

/* ── 15 & 16. Privacy Consent & Action Footer ─────────────────────────────── */
export function PrivacyConsentPanel({
  checked,
  onChange,
  consentText,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  consentText: string;
}) {
  return (
    <div className="rounded-2xl border border-[#BAE6FD] dark:border-[#1B4965] bg-[#E0F7FA]/45 dark:bg-[#0D2B3E]/50 p-3.5 space-y-1.5">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--lb-text)]">
        <Shield className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
        <span>Privacy &amp; consent</span>
      </div>
      <label className="flex items-start gap-2 text-xs text-[var(--lb-text)] cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5"
        />
        <span>{consentText}</span>
      </label>
      <p className="text-[11px] text-[var(--lb-muted)] pl-6">
        Your report and attachments are sent to the LifeBridge AI backend for triage and verification only after you grant consent.
      </p>
    </div>
  );
}

export function IncidentActionFooter({
  busy,
  canSubmit,
  disabledReason,
  analyzingLabel,
  hasDirtyData,
  onClearAll,
}: {
  busy: boolean;
  canSubmit: boolean;
  disabledReason?: string;
  analyzingLabel: string;
  hasDirtyData: boolean;
  onClearAll: () => void;
}) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="pt-2 border-t border-[var(--lb-border)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {confirmClear ? (
          <div className="inline-flex items-center gap-2 text-xs">
            <span className="text-warning font-semibold">Discard entered details?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmClear(false);
                onClearAll();
              }}
              className="rounded-lg bg-critical px-2.5 py-1 text-white font-semibold"
            >
              Confirm Clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded-lg border border-[var(--lb-border)] px-2.5 py-1 font-semibold"
            >
              Keep
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => (hasDirtyData ? setConfirmClear(true) : onClearAll())}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] px-3.5 py-2 text-xs font-semibold hover:border-brand min-h-[42px]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear All</span>
          </button>
        )}

        <button
          type="submit"
          disabled={busy || !canSubmit}
          className="inline-flex items-center gap-2 rounded-full lb-gradient-primary px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-card hover:opacity-95 disabled:opacity-50 min-h-[42px]"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>{busy ? analyzingLabel : "Analyze with Gemini →"}</span>
        </button>
      </div>

      {!canSubmit && disabledReason && (
        <p className="text-[11px] text-[var(--lb-muted)] text-right">{disabledReason}</p>
      )}
    </div>
  );
}
