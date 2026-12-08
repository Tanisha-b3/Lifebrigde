import { useState } from "react";
import { ChevronDown, ChevronUp, Edit3, FileSearch, Info, ShieldCheck, Undo2, X, Check } from "lucide-react";
import type { IncidentRecord } from "../../types/incident";
import { VerificationBadge } from "../StatusBadges";
import { COPY, fill } from "./copy";
import { factLabel } from "./signals";

type Fact = IncidentRecord["facts"][number];
type Lang = "en" | "hi";

/* ---------------------------------------------------------------- fact card */

export function ExtractedFactCard({
  lang,
  fact,
  index,
  evidenceLabels,
  selected,
  related,
  original,
  onTrace,
  onSave,
}: {
  lang: Lang;
  fact: Fact;
  index: number;
  evidenceLabels: string[];
  selected: boolean;
  /** Highlighted because the selected action may rely on it (inferred in the browser). */
  related: boolean;
  /** Statement as first extracted, kept for this session after an edit. */
  original: string | undefined;
  onTrace: () => void;
  onSave: (next: string, original: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fact.fact);
  const [open, setOpen] = useState(false);
  const edited = fact.userCorrected || original !== undefined;
  const label = factLabel(index);

  return (
    <li
      id={`fact-${fact.id}`}
      className={`oi-trace rounded-2xl border p-4 space-y-2.5 ${
        selected ? "border-teal bg-ice/60 dark:bg-teal-950/30 ring-2 ring-electric/50 oi-flash" : related ? "border-teal/60 bg-ice/30 dark:bg-teal-950/15" : "border-[var(--lb-border)] bg-[var(--lb-card)]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="oi-mono text-[11px] font-semibold text-teal">{label}</span>
            {evidenceLabels.length > 0 && (
              <span className="oi-mono text-[10px] rounded bg-[var(--lb-bg)] border border-[var(--lb-border)] px-1.5 py-0.5 text-[var(--lb-muted)]">
                ← {evidenceLabels.join(", ")}
              </span>
            )}
            {edited && <span className="rounded-full bg-amber-50 dark:bg-amber-950/40 text-warning border border-amber-200 dark:border-amber-900 px-2 py-0.5 text-[10px] font-bold">{lang === "hi" ? "आपके द्वारा संपादित" : "Edited by you"}</span>}
          </div>
          {editing ? (
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor={`edit-${fact.id}`}>Edit {label}</label>
              <input
                id={`edit-${fact.id}`}
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditing(false);
                  if (e.key === "Enter" && draft.trim()) {
                    onSave(draft.trim(), original ?? fact.fact);
                    setEditing(false);
                  }
                }}
                className="flex-1 min-w-[200px] rounded-lg border border-teal bg-[var(--lb-card)] px-3 min-h-[44px] text-sm"
              />
              <button
                type="button"
                disabled={!draft.trim() || draft.trim() === fact.fact}
                onClick={() => {
                  onSave(draft.trim(), original ?? fact.fact);
                  setEditing(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg oi-grad-primary text-white px-4 min-h-[44px] text-xs font-bold disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" /> Save
              </button>
              <button type="button" onClick={() => setEditing(false)} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] px-3 min-h-[44px] text-xs font-semibold">
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            </div>
          ) : (
            <p className="text-[15px] font-medium leading-snug">{fact.fact}</p>
          )}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Details for ${label}`}
          onClick={() => setOpen((v) => !v)}
          className="h-10 w-10 shrink-0 rounded-lg flex items-center justify-center text-[var(--lb-muted)] hover:bg-[var(--lb-bg)]"
        >
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <VerificationBadge status={fact.detailedStatus} />
        <button
          type="button"
          aria-pressed={selected}
          onClick={onTrace}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 min-h-[40px] text-xs font-semibold ${selected ? "border-teal bg-teal text-white" : "border-[var(--lb-border)] hover:border-teal"}`}
        >
          <FileSearch className="h-3.5 w-3.5" aria-hidden="true" /> {selected ? (lang === "hi" ? "ट्रेस चालू" : "Tracing") : lang === "hi" ? "साक्ष्य ट्रेस करें" : "Trace evidence"}
        </button>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setDraft(fact.fact);
              setEditing(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] px-3 min-h-[40px] text-xs font-semibold hover:border-teal"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> {lang === "hi" ? "संपादित करें" : "Edit"}
          </button>
        )}
      </div>

      {open && (
        <dl className="rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-3 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-xs">
          <dt className="text-[var(--lb-muted)]">Source reference</dt>
          <dd className="oi-mono font-semibold">{fact.source}</dd>
          <dt className="text-[var(--lb-muted)]">Authority</dt>
          <dd className="font-semibold">{fact.authority}</dd>
          {original !== undefined && original !== fact.fact && (
            <>
              <dt className="text-[var(--lb-muted)]">Original statement</dt>
              <dd className="flex items-start gap-1.5"><Undo2 className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" /> {original}</dd>
            </>
          )}
          {edited && (
            <>
              <dt className="text-[var(--lb-muted)]">After edit</dt>
              <dd>Provenance kept. Your edit is a user report and still needs review; it does not make the fact verified.</dd>
            </>
          )}
        </dl>
      )}
    </li>
  );
}

/* ---------------------------------------------------------------- donut */

export interface VerificationCounts {
  total: number;
  verified: number;
  review: number;
  conflicting: number;
}

export function verificationCounts(incident: IncidentRecord): VerificationCounts {
  const facts = incident.facts;
  const conflicting = facts.filter((f) => f.detailedStatus === "Conflicting").length;
  return {
    total: facts.length,
    verified: facts.filter((f) => f.independently_verified).length,
    review: facts.filter((f) => f.requires_review && f.detailedStatus !== "Conflicting").length,
    conflicting,
  };
}

export function VerificationDonut({ counts, lang }: { counts: VerificationCounts; lang: Lang }) {
  const { total, verified, review, conflicting } = counts;
  const t = Math.max(1, total);
  const pct = (n: number) => Math.round((n / t) * 100);
  const segs = [
    { n: verified, color: "#059669" },
    { n: review, color: "#D97706" },
    { n: conflicting, color: "#DC2626" },
  ];
  let offset = 0;
  const desc = `${verified} of ${total} verified. Officially verified ${verified} (${pct(verified)}%), needs review ${review} (${pct(review)}%), conflicting ${conflicting} (${pct(conflicting)}%).`;
  return (
    <div className="flex flex-wrap items-center gap-3.5">
      <div className="relative h-20 w-20 shrink-0" role="img" aria-label={desc}>
        <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90" aria-hidden="true">
          <circle cx="18" cy="18" r="15.915" fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-200 dark:text-slate-700" />
          {segs.map((s, i) => {
            const len = (s.n / t) * 100;
            const el = len > 0 && (
              <circle
                key={i} cx="18" cy="18" r="15.915" fill="none" stroke={s.color} strokeWidth="4" pathLength={100}
                strokeDasharray={`${len} ${100 - len}`} strokeDashoffset={-offset} className="oi-sweep"
                style={{ ["--oi-from" as string]: 0, ["--oi-to" as string]: -offset } as React.CSSProperties}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="oi-mono text-base font-extrabold leading-none">{verified}/{total}</span>
          <span className="text-[10px] text-[var(--lb-muted)]">{lang === "hi" ? "सत्यापित" : "Verified"}</span>
        </div>
      </div>
      <ul className="flex-1 min-w-[160px] space-y-1 text-xs">
        {[
          { label: lang === "hi" ? "आधिकारिक रूप से सत्यापित" : "Officially verified", n: verified, dot: "bg-verified", shape: "rounded-full" },
          { label: lang === "hi" ? "समीक्षा आवश्यक" : "Needs review", n: review, dot: "bg-warning", shape: "rounded-sm" },
          { label: lang === "hi" ? "विरोधाभासी" : "Conflicting", n: conflicting, dot: "bg-critical", shape: "rotate-45 rounded-[2px]" },
        ].map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><span className={`h-3 w-3 ${r.dot} ${r.shape}`} aria-hidden="true" />{r.label}</span>
            <span className="oi-mono font-bold">{r.n} ({pct(r.n)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function VerificationSummary({ lang, incident, onOpen }: { lang: Lang; incident: IncidentRecord; onOpen: () => void }) {
  const c = COPY[lang];
  const counts = verificationCounts(incident);
  const { total, verified } = counts;
  return (
    <section aria-labelledby="oi-verify-title" className="oi-card p-3.5 space-y-2.5">
      <h2 id="oi-verify-title" className="oi-heading text-base font-bold inline-flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" /> {c.verification}
      </h2>
      <div className="flex flex-col md:flex-row md:items-stretch gap-3">
      <div className="md:basis-2/5 md:shrink-0 flex items-center"><div className="w-full"><VerificationDonut counts={counts} lang={lang} /></div></div>
      <div className="md:flex-1 rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-3 text-xs leading-relaxed text-[var(--lb-muted)] space-y-1.5">
        <p className="flex items-start gap-2">
          <Info className="h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
          <span>
            {total === 0
              ? lang === "hi" ? "इस रिपोर्ट से कोई तथ्य नहीं निकाला गया।" : "No facts were extracted from this report."
              : fill(
                  lang === "hi"
                    ? "आपकी रिपोर्ट से {n} तथ्य निकाले गए। {v}"
                    : "{n} facts were extracted from your report. {v}",
                  {
                    n: total,
                    v: verified === 0
                      ? lang === "hi" ? "किसी की भी आधिकारिक स्रोत से स्वतंत्र पुष्टि नहीं हुई है।" : "None have been independently confirmed against an official source."
                      : lang === "hi" ? `${verified} आधिकारिक स्रोत से मेल खाते हैं।` : `${verified} matched an official source.`,
                  },
                )}
          </span>
        </p>
        <p>
          {lang === "hi"
            ? "उपयोगकर्ता या दस्तावेज़ की जानकारी अपने आप सत्यापित नहीं मानी जाती। असत्यापित का मतलब गलत नहीं है, और शून्य विरोधाभास सटीकता का प्रमाण नहीं है।"
            : "Information from users or documents is never treated as verified automatically. Unverified does not mean false, and zero conflicts does not prove accuracy."}
        </p>
      </div>
      </div>
      <button type="button" onClick={onOpen} className="w-full inline-flex items-center justify-center gap-2 rounded-xl oi-grad-primary text-white font-bold text-sm min-h-[48px] hover:brightness-110">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" /> {c.openVerification}
      </button>
    </section>
  );
}
