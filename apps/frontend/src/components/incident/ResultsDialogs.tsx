import { useState, type ReactNode } from "react";
import { MapPin, X } from "lucide-react";
import type { Lang } from "../../i18n";
import type { EvidenceItem } from "../../types/incident";
import { COPY } from "./copy";
import { evidenceLabel } from "./signals";
import { useDialog } from "./useDialog";

export function EvidenceDrawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="fixed inset-0 z-[60] flex bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="h-full w-full max-w-md bg-[var(--lb-bg)] overflow-y-auto p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} className="ml-auto flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 min-h-[44px] text-sm font-semibold">
          <X className="h-4 w-4" aria-hidden="true" /> Close
        </button>
        {children}
      </div>
    </div>
  );
}

export function EvidenceModal({ evidence, index, onClose }: { evidence: EvidenceItem; index: number; onClose: () => void }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="oi-ev-title" className="oi-card w-full max-w-lg p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="oi-mono text-[11px] font-semibold text-teal">{evidenceLabel(index)}</p>
            <h2 id="oi-ev-title" className="oi-heading text-lg font-bold">{evidence.title}</h2>
            <p className="text-xs text-[var(--lb-muted)]">Source: {evidence.sourceLabel}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-11 w-11 rounded-full flex items-center justify-center hover:bg-[var(--lb-bg)]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {evidence.previewUrl && <img src={evidence.previewUrl} alt={evidence.title} className="w-full max-h-72 object-contain rounded-xl" />}
        <blockquote className="border-l-4 border-teal/60 bg-[var(--lb-bg)] rounded-r-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
          {evidence.content ?? evidence.transcript ?? "Binary attachment — metadata only."}
        </blockquote>
      </div>
    </div>
  );
}

export function LocationDialog({ lang, initial, onClose, onConfirm }: { lang: Lang; initial: string; onClose: () => void; onConfirm: (v: string) => void }) {
  const c = COPY[lang];
  const ref = useDialog<HTMLDivElement>(onClose);
  const [value, setValue] = useState(initial);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="oi-loc-title" className="oi-card w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-xl bg-ice text-teal dark:bg-teal-950/50 flex items-center justify-center">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="oi-loc-title" className="oi-heading text-lg font-bold">{c.confirmLocation}</h2>
        </div>
        <p className="text-sm text-[var(--lb-muted)]">{c.notYourLocation}</p>
        <label className="block text-sm font-semibold" htmlFor="oi-loc-input">{c.reportedLocation}</label>
        <input
          id="oi-loc-input"
          data-autofocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 min-h-[48px] text-sm"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[var(--lb-border)] px-5 min-h-[48px] text-sm font-semibold">
            {lang === "hi" ? "रद्द करें" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={!value.trim()}
            onClick={() => onConfirm(value.trim())}
            className="rounded-xl oi-grad-primary text-white px-5 min-h-[48px] text-sm font-bold disabled:opacity-50"
          >
            {lang === "hi" ? "पुष्टि करें" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
