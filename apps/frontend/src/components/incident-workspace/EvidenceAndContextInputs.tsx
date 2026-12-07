import { useState } from "react";
import {
  Camera,
  CheckCircle2,
  CloudRain,
  Eye,
  FileText,
  Link2,
  Navigation,
  Paperclip,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { ComposerAttachment } from "./types";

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
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${attachment.name}`}
            className="p-1.5 rounded-lg hover:bg-red-50 text-[var(--lb-muted)] hover:text-critical"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
          <Paperclip className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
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
          aria-label="Weather observation"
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
            aria-label="Road condition note"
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
          aria-label="Official alert or news URL"
          className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
        />
      )}
    </div>
  );
}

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
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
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
