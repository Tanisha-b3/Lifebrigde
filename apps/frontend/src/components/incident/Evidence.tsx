
import { useState } from "react";
import { ChevronDown, ChevronUp, CloudRain, Eye, FileText, Image as ImageIcon, Info, Link2, Mic, Newspaper, Plus, UserCheck } from "lucide-react";
import type { EvidenceItem } from "../../types/incident";
import { DataStatusPill } from "../StatusBadges";
import { COPY } from "./copy";
import { evidenceLabel, evidenceState } from "./signals";

export interface TraceNote {
  /** Why this evidence is highlighted, e.g. "Cited by F-02". */
  reason: string;
  sourceRef: string;
  status: string;
  /** Sentence in the evidence that best matches the fact. Approximate, computed in the browser. */
  sentence: string | null;
}

function KindIcon({ kind }: { kind: EvidenceItem["kind"] }) {
  const cls = "h-3.5 w-3.5";
  if (kind === "audio") return <Mic className={cls} />;
  if (kind === "image") return <ImageIcon className={cls} />;
  if (kind === "weather" || kind === "traffic") return <CloudRain className={cls} />;
  if (kind === "news") return <Newspaper className={cls} />;
  return <FileText className={cls} />;
}

/** Explains a highlight and, when the backend gives no span, says so plainly. */
export function EvidenceTraceOverlay({ lang, note }: { lang: "en" | "hi"; note: TraceNote }) {
  return (
    <div role="note" className="rounded-xl border border-teal bg-ice/70 dark:bg-teal-950/30 p-3 text-xs space-y-1.5">
      <p className="flex items-center gap-1.5 font-bold text-teal">
        <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> {note.reason}
      </p>
      <p className="text-[var(--lb-muted)]">
        {lang === "hi" ? "स्रोत संदर्भ" : "Source reference"}: <span className="oi-mono">{note.sourceRef}</span> · {note.status}
      </p>
      <p className="text-[var(--lb-muted)] flex items-start gap-1.5">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          {note.sentence
            ? lang === "hi"
              ? "विश्लेषण ने सटीक पाठ-अंश नहीं दिया। सबसे मिलता-जुलता वाक्य चिह्नित है (आपके ब्राउज़र में अनुमानित)।"
              : "The analysis did not return an exact text span. The closest sentence is marked (approximate, matched in your browser)."
            : lang === "hi"
              ? "सटीक पाठ-अंश उपलब्ध नहीं; पूरा स्रोत दस्तावेज़ हाइलाइट है।"
              : "Exact text span not available; the whole source document is highlighted."}
        </span>
      </p>
    </div>
  );
}

function Document({ text, mark, expanded }: { text: string; mark: string | null; expanded: boolean }) {
  const idx = mark ? text.indexOf(mark) : -1;
  const body =
    idx >= 0 && mark ? (
      <>
        {text.slice(0, idx)}
        <mark className="oi-mark text-inherit">{mark}</mark>
        {text.slice(idx + mark.length)}
      </>
    ) : (
      text
    );
  return (
    <blockquote className="border-l-4 border-teal/60 bg-[var(--lb-bg)] rounded-r-lg px-3 py-2 text-xs leading-relaxed">
      <p className={expanded ? "" : "line-clamp-3"}>{body}</p>
    </blockquote>
  );
}

export function EvidencePreviewCard({
  lang,
  evidence,
  index,
  highlighted,
  note,
  onPreview,
}: {
  lang: "en" | "hi";
  evidence: EvidenceItem;
  index: number;
  highlighted: boolean;
  note: TraceNote | null;
  onPreview: (ev: EvidenceItem) => void;
}) {
  const c = COPY[lang];
  const [expanded, setExpanded] = useState(false);
  const state = evidenceState(evidence);
  const text = evidence.content ?? evidence.transcript ?? null;
  const external = state.tone === "external";
  const isOpen = expanded || highlighted;

  return (
    <article
      id={`evidence-${evidence.id}`}
      aria-label={`${evidenceLabel(index)} ${evidence.title}`}
      className={`oi-trace rounded-2xl border p-3 space-y-2 shadow-sm transition-shadow hover:shadow-md ${
        highlighted ? "border-teal bg-ice/40 dark:bg-teal-950/20 ring-2 ring-electric/50 oi-flash" : "border-[var(--lb-border)] bg-[var(--lb-card)]"
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="h-8 w-8 shrink-0 rounded-lg bg-gradient-to-br from-ice to-white text-teal border border-teal/20 dark:from-teal-950/60 dark:to-teal-950/30 flex items-center justify-center">
          <KindIcon kind={evidence.kind} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="oi-mono rounded-md bg-teal/10 px-1.5 py-0.5 text-[11px] font-semibold text-teal">{evidenceLabel(index)}</span>
            {external ? <DataStatusPill status={evidence.dataStatus} /> : null}
          </div>
          <h3 className="oi-heading mt-1 text-[13px] font-bold leading-snug break-words">{evidence.title}</h3>
          <p className="text-xs text-[var(--lb-muted)] break-words">Source: {evidence.sourceLabel}</p>
        </div>
      </div>

      {evidence.previewUrl && <img src={evidence.previewUrl} alt={evidence.title} className="w-full max-h-32 object-cover rounded-xl" />}
      {text && <Document text={text} mark={note?.sentence ?? null} expanded={isOpen} />}

      <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--lb-bg)] border border-[var(--lb-border)] px-2 py-0.5">
          <UserCheck className="h-3 w-3" aria-hidden="true" /> {state.label}
        </span>
        {!external && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-warning border border-amber-200 dark:border-amber-900 px-2 py-0.5">
            {c.needsReview}
          </span>
        )}
        {evidence.timestamp && <span className="text-[var(--lb-muted)]">{evidence.timestamp}</span>}
      </div>

      {note && <EvidenceTraceOverlay lang={lang} note={note} />}

      <div className="flex gap-2 [&>button]:flex-1 sm:[&>button]:flex-none [&>button]:justify-center">
        <button type="button" onClick={() => onPreview(evidence)} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] px-2.5 min-h-[32px] text-[11px] font-semibold hover:border-teal">
          <Eye className="h-3.5 w-3.5" /> Preview
        </button>
        {text && text.length > 160 && !highlighted && (
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] px-2.5 min-h-[32px] text-[11px] font-semibold hover:border-teal">
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {expanded ? "Collapse" : "Expand"}
          </button>
        )}
      </div>
    </article>
  );
}

export function EvidenceExplorer({
  lang,
  evidence,
  isDemo,
  notes,
  highlightedIds,
  layout = "column",
  onPreview,
  onAddEvidence,
}: {
  lang: "en" | "hi";
  evidence: EvidenceItem[];
  isDemo?: boolean;
  notes: Map<string, TraceNote>;
  highlightedIds: Set<string>;
  layout?: "column" | "grid";
  onPreview: (ev: EvidenceItem) => void;
  onAddEvidence: () => void;
}) {
  const c = COPY[lang];
  return (
    <section aria-labelledby="oi-evidence-title" className="oi-card p-3 sm:p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 select-none">
        <h2 id="oi-evidence-title" className="oi-heading text-sm font-bold inline-flex items-center gap-2">
          {c.originalEvidence}
          <span className="oi-mono rounded-full bg-[var(--lb-bg)] border border-[var(--lb-border)] px-2 py-0.5 text-[11px]">{evidence.length}</span>
        </h2>
        {isDemo && <DataStatusPill status="demo" />}
      </div>
      <div className={layout === "grid" ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3" : "space-y-2"}>
        {evidence.map((ev, i) => (
          <EvidencePreviewCard
            key={ev.id}
            lang={lang}
            evidence={ev}
            index={i}
            highlighted={highlightedIds.has(ev.id)}
            note={notes.get(ev.id) ?? null}
            onPreview={onPreview}
          />
        ))}
        <button
          type="button"
          onClick={onAddEvidence}
          className={`w-full rounded-2xl border-2 border-dashed border-teal/40 hover:border-teal hover:bg-ice/40 dark:hover:bg-teal-950/20 p-4 text-center transition-colors ${
            layout === "grid" ? "flex flex-col items-center justify-center min-h-[120px]" : "min-h-[56px]"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {c.addEvidence}
          </span>
          <span className="block text-xs text-[var(--lb-muted)] mt-0.5">{c.addEvidenceHint}</span>
        </button>
      </div>
    </section>
  );
}
