import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Copy as CopyIcon, Download, Info, Printer, X } from "lucide-react";
import type { IncidentRecord } from "../../types/incident";
import { COPY } from "./copy";
import { ACTION_META, ACTION_STATUS, evidenceLabel, factLabel, type Assessment, type ReportedSignals, type TimelineItem } from "./signals";
import { useDialog } from "./useDialog";

type Lang = "en" | "hi";

/* ---------------------------------------------------------------- timeline */

export function IncidentTimeline({ lang, items }: { lang: Lang; items: TimelineItem[] }) {
  const c = COPY[lang];
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-labelledby="oi-timeline-title" className="oi-card p-5 sm:p-6 max-w-3xl">
      <h2 id="oi-timeline-title" className="oi-heading text-base font-bold mb-1">{c.timeline}</h2>
      <p className="text-xs text-[var(--lb-muted)] mb-5">{lang === "hi" ? "केवल वास्तव में दर्ज घटनाएँ। जहाँ समय दर्ज नहीं है, वहाँ कोई समय नहीं दिखाया जाता।" : "Only events that were actually recorded. Where no time was recorded, none is shown."}</p>
      <ol className="relative border-l-2 border-[var(--lb-border)] ml-3 space-y-5">
        {items.map((it) => {
          const expanded = open === it.id;
          return (
            <li key={it.id} className="pl-6 relative">
              <span className="absolute -left-[9px] top-1.5 h-4 w-4 rounded-full bg-[var(--lb-card)] border-[3px] border-teal" aria-hidden="true" />
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : it.id)} className="w-full text-left flex items-start justify-between gap-3 min-h-[44px]">
                <span>
                  <span className="oi-mono block text-[11px] font-semibold text-teal">
                    {it.at ? <time dateTime={it.at}>{new Date(it.at).toLocaleString()}</time> : lang === "hi" ? "विश्लेषण के दौरान" : "During analysis"}
                  </span>
                  <span className="oi-heading text-sm font-bold">{it.title}</span>
                </span>
                {expanded ? <ChevronUp className="h-4 w-4 mt-1 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 mt-1 shrink-0" aria-hidden="true" />}
              </button>
              {expanded && (
                <dl className="mt-2 rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-3 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-xs">
                  <dt className="text-[var(--lb-muted)]">Detail</dt><dd>{it.detail}</dd>
                  <dt className="text-[var(--lb-muted)]">Actor</dt><dd className="font-semibold">{it.actor}</dd>
                  <dt className="text-[var(--lb-muted)]">Source</dt><dd className="font-semibold">{it.source}</dd>
                </dl>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---------------------------------------------------------------- report */

interface ReportOptions {
  location: boolean;
  people: boolean;
  evidenceText: boolean;
}

export function buildReport(incident: IncidentRecord, a: Assessment, s: ReportedSignals, title: string, o: ReportOptions): string {
  const L: string[] = [];
  const hasLoc = incident.location && incident.location !== "Not specified";
  L.push(`LIFEBRIDGE AI — INCIDENT REPORT`, `${incident.id}`, "");
  L.push(`${title}`);
  L.push(`Risk assessment: ${a.effective.toUpperCase()}${a.mismatch ? ` (stored assessment was ${a.stored.toUpperCase()}; flagged for urgent human review)` : ""}`);
  if (a.signals.length) L.push(`Signals: ${a.signals.join("; ")}`);
  L.push(`Verification: ${incident.facts.filter((f) => f.independently_verified).length}/${incident.facts.length} facts verified. UNVERIFIED, USER-REPORTED INFORMATION.`);
  if (o.location) L.push(`Reported location: ${hasLoc ? incident.location : "Not reported"}${incident.locationConfirmed ? "" : " (not confirmed)"}`);
  L.push("", "SUMMARY (AI-generated)", incident.summary);

  const hazards = [s.waterLevel && `water level ${s.waterLevel}`, s.floor && `people on: ${s.floor}`, s.power && `electricity ${s.power.toLowerCase()}`].filter(Boolean);
  if (hazards.length) L.push("", "REPORTED HAZARDS", ...hazards.map((h) => `- ${h}`));
  if (o.people && s.people.total !== null) L.push("", `PEOPLE AFFECTED (reported): ${s.people.total}`);

  L.push("", "EXTRACTED FACTS");
  incident.facts.forEach((f, i) => L.push(`${factLabel(i)} ${f.fact} [${f.detailedStatus}; source: ${f.source}]`));
  L.push("", "RECOMMENDED ACTIONS (prepared only; nothing has been dispatched)");
  incident.actions
    .filter((x) => x.type !== "emergency_call")
    .forEach((x) => L.push(`- ${ACTION_META[x.type]?.title ?? x.title}: ${ACTION_STATUS[x.status].label}`));
  L.push("", "EVIDENCE REFERENCES");
  incident.evidence.forEach((e, i) => {
    L.push(`${evidenceLabel(i)} ${e.title} (${e.sourceLabel})`);
    if (o.evidenceText && e.content) L.push(`    "${e.content}"`);
  });
  L.push("", "This report is non-diagnostic. LifeBridge AI does not place calls or dispatch services. Call 112 for emergency assistance.");
  return L.join("\n");
}

export function IncidentReportPreview({
  lang,
  incident,
  assessment,
  signals,
  title,
  mode,
  onClose,
  onDone,
}: {
  lang: Lang;
  incident: IncidentRecord;
  assessment: Assessment;
  signals: ReportedSignals;
  title: string;
  mode: "share" | "export";
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const c = COPY[lang];
  const ref = useDialog<HTMLDivElement>(onClose);
  const [opts, setOpts] = useState<ReportOptions>({ location: true, people: true, evidenceText: mode === "export" });
  const [ok, setOk] = useState(false);
  const text = useMemo(() => buildReport(incident, assessment, signals, title, opts), [incident, assessment, signals, title, opts]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      onDone("Report copied to clipboard");
    } catch {
      onDone("Could not copy automatically. Select the text and copy it manually.");
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${incident.id}-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onDone("Report downloaded");
  }

  const toggle = (key: keyof ReportOptions, label: string, hint: string) => (
    <label className="flex items-start gap-3 rounded-xl border border-[var(--lb-border)] p-3 cursor-pointer min-h-[56px]">
      <input type="checkbox" checked={opts[key]} onChange={(e) => setOpts((p) => ({ ...p, [key]: e.target.checked }))} className="mt-1 h-5 w-5" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-[var(--lb-muted)]">{hint}</span>
      </span>
    </label>
  );

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="oi-report-title" className="h-full w-full max-w-xl bg-[var(--lb-card)] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="oi-mono text-[11px] font-semibold text-teal">{incident.id}</p>
            <h2 id="oi-report-title" className="oi-heading text-xl font-extrabold">{c.reportPreview}</h2>
            <p className="text-sm text-[var(--lb-muted)]">{c.reviewBeforeShare}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-11 w-11 rounded-full flex items-center justify-center hover:bg-[var(--lb-bg)]"><X className="h-5 w-5" /></button>
        </div>

        <p className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs font-semibold text-amber-900 dark:text-amber-100">
          <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" /> {c.unverifiedNote}
        </p>

        <div className="space-y-2">
          {toggle("location", "Include reported location", "Leave out if you do not want a precise place shared.")}
          {toggle("people", "Include number of people", "Counts only; no names, ages or conditions.")}
          {toggle("evidenceText", "Include original evidence text", "Your exact words, which may contain private details.")}
        </div>

        <label htmlFor="oi-report-text" className="sr-only">Report preview</label>
        <textarea id="oi-report-text" readOnly rows={16} value={text} className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 text-xs oi-mono leading-relaxed" />

        <label className="flex items-start gap-3 rounded-xl border border-[var(--lb-border)] p-3 cursor-pointer">
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 h-5 w-5" />
          <span className="text-sm">{c.reviewConfirm}</span>
        </label>

        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!ok} onClick={copy} className="inline-flex items-center gap-2 rounded-xl oi-grad-primary text-white px-4 min-h-[48px] text-sm font-bold disabled:opacity-50">
            <CopyIcon className="h-4 w-4" /> Copy
          </button>
          <button type="button" disabled={!ok} onClick={download} className="inline-flex items-center gap-2 rounded-xl border border-[var(--lb-border)] px-4 min-h-[48px] text-sm font-semibold disabled:opacity-50 hover:border-teal">
            <Download className="h-4 w-4" /> Download .txt
          </button>
          <button type="button" disabled={!ok} onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl border border-[var(--lb-border)] px-4 min-h-[48px] text-sm font-semibold disabled:opacity-50 hover:border-teal">
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>
    </div>
  );
}
