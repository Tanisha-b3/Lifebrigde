import { useState } from "react";
import {
  AlertTriangle,
  Baby,
  Check,
  ClipboardList,
  Cpu,
  Flame,
  GitCompare,
  HeartPulse,
  Layers,
  MapPin,
  ShieldAlert,
  Sparkles,
  Target,
  User,
  Users,
  Volume2,
  Waves,
} from "lucide-react";
import type { IncidentRecord } from "../../types/incident";
import { speak } from "../../useSpeech";
import { COPY } from "./copy";
import { priorityStyle } from "./Header";
import type { Assessment, PeopleCounts } from "./signals";

type Lang = "en" | "hi";

/* ---------------------------------------------------------------- AI summary */

export function AIAnalyzedSummary({ lang, incident, originalText }: { lang: Lang; incident: IncidentRecord; originalText: string }) {
  const c = COPY[lang];
  const [compare, setCompare] = useState(false);
  const gemini = incident.aiStatus === "ok";
  return (
    <section aria-labelledby="oi-summary-title" className="oi-card p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="oi-summary-title" className="oi-heading text-sm font-bold inline-flex items-center gap-2">
          <span className="h-7 w-7 rounded-lg oi-grad-primary text-white flex items-center justify-center">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          {c.aiSummary}
        </h2>
        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${gemini ? "bg-ice text-teal dark:bg-teal-950/50" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
          {gemini ? "Powered by Gemini" : "Rule-based fallback · no AI used"}
        </span>
      </div>
      <p className="text-sm leading-relaxed border-l-4 border-teal pl-3">{incident.summary}</p>
      <p className="text-[11px] text-[var(--lb-muted)]">
        {lang === "hi" ? "यह AI-निर्मित सारांश है, मूल साक्ष्य नहीं। मूल साक्ष्य बाएँ/साक्ष्य टैब में अपरिवर्तित है।" : "This is a generated summary, not original evidence. The original evidence is kept unchanged."}
      </p>
      <button type="button" aria-expanded={compare} onClick={() => setCompare((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] px-2.5 min-h-[34px] text-xs font-semibold hover:border-teal">
        <GitCompare className="h-3.5 w-3.5" aria-hidden="true" /> {lang === "hi" ? "मूल बनाम सारांश" : "Compare original vs summary"}
      </button>
      {compare && (
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--lb-muted)] mb-1">{lang === "hi" ? "मूल साक्ष्य" : "Original evidence"}</p>
            {originalText}
          </div>
          <div className="rounded-xl border border-teal/40 bg-ice/50 dark:bg-teal-950/20 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-teal mb-1">{lang === "hi" ? "AI सारांश" : "AI summary"}</p>
            {incident.summary}
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- intent */

export function intentExplanation(a: Assessment, category: IncidentRecord["category"]): string {
  const ids = new Set(a.engine.matchedRules);
  if (ids.has("rescue_requested") || ids.has("stranded_people")) return "The reporter is asking for rescue and evacuation help for people who cannot leave on their own.";
  if (category === "disaster") return "The reporter is asking for help responding to a disaster.";
  if (category === "medical" || ids.has("injury") || ids.has("chest_pain")) return "The reporter needs emergency medical help and a clear handover for responders.";
  return "The reporter needs help with the situation described.";
}

export function HumanIntentCard({ lang, incident, assessment }: { lang: Lang; incident: IncidentRecord; assessment: Assessment }) {
  const c = COPY[lang];
  return (
    <section aria-labelledby="oi-intent-title" className="rounded-2xl border border-teal/30 bg-gradient-to-br from-ice to-white dark:from-teal-950/40 dark:to-[var(--lb-card)] p-5 flex items-start gap-4">
      <span className="h-12 w-12 shrink-0 rounded-2xl oi-grad-primary text-white flex items-center justify-center shadow-card">
        <Target className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="space-y-1">
        <h2 id="oi-intent-title" className="text-xs font-bold uppercase tracking-widest text-teal">{c.humanIntent}</h2>
        <p className="oi-heading text-lg font-extrabold leading-snug">{incident.detectedIntent}</p>
        <p className="text-sm text-[var(--lb-muted)] leading-relaxed">{intentExplanation(assessment, incident.category)}</p>
        <p className="text-xs font-semibold text-warning">{c.intentInferred}</p>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- people */

export function AffectedPeoplePanel({ lang, people }: { lang: Lang; people: PeopleCounts }) {
  const c = COPY[lang];
  const rows = [
    { key: "elderly", label: lang === "hi" ? "बुज़ुर्ग निवासी" : "Elderly residents", n: people.elderly, icon: User },
    { key: "infants", label: lang === "hi" ? "शिशु" : "Infant", n: people.infants, icon: Baby },
    { key: "children", label: lang === "hi" ? "बच्चे" : "Children", n: people.children, icon: Users },
    { key: "adults", label: lang === "hi" ? "वयस्क" : "Adults", n: people.adults, icon: User },
  ].filter((r) => r.n !== null);
  return (
    <section aria-labelledby="oi-people-title" className="oi-card p-5 space-y-3">
      <h2 id="oi-people-title" className="oi-heading text-base font-bold inline-flex items-center gap-2">
        <Users className="h-4 w-4 text-teal" aria-hidden="true" /> {c.peopleAffected}
      </h2>
      {rows.length === 0 && people.total === null ? (
        <p className="text-sm text-[var(--lb-muted)]">{c.notReported}</p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {rows.map((r) => {
            const Icon = r.icon;
            return (
              <li key={r.key} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 flex items-center gap-3">
                <span className="h-10 w-10 rounded-full bg-ice text-teal dark:bg-teal-950/50 flex items-center justify-center"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <div className="oi-mono text-xl font-extrabold leading-none">{r.n}</div>
                  <div className="text-[11px] text-[var(--lb-muted)] mt-0.5">{r.label}</div>
                </div>
              </li>
            );
          })}
          <li className="rounded-xl border-2 border-teal/40 bg-ice/50 dark:bg-teal-950/20 p-3 flex items-center gap-3">
            <span className="h-10 w-10 rounded-full oi-grad-primary text-white flex items-center justify-center"><Users className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <div className="oi-mono text-xl font-extrabold leading-none">{people.total ?? "—"}</div>
              <div className="text-[11px] text-[var(--lb-muted)] mt-0.5">{lang === "hi" ? "कुल बताए गए फंसे लोग" : "Total reported stranded"}</div>
            </div>
          </li>
        </ul>
      )}
      <p className="text-xs text-[var(--lb-muted)]">{lang === "hi" ? "संख्याएँ रिपोर्ट के अनुसार हैं; नाम, उम्र या चोट अनुमानित नहीं की गईं।" : "Counts are as reported. Names, ages and injuries are never inferred."}</p>
    </section>
  );
}

/* ---------------------------------------------------------------- safety guidance */

export function SafetyGuidancePanel({
  lang,
  steps,
  priority,
  source,
}: {
  lang: Lang;
  steps: string[];
  priority: Assessment["effective"];
  source: "engine" | "stored";
}) {
  const c = COPY[lang];
  const [done, setDone] = useState<Set<number>>(new Set());
  const urgent = priority === "urgent";
  function toggle(i: number) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }
  return (
    <section
      aria-labelledby="oi-guidance-title"
      className={`rounded-2xl border p-3.5 space-y-2 ${urgent ? "border-red-300 bg-red-50/70 dark:border-red-900 dark:bg-red-950/25" : "border-amber-300 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/25"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="oi-guidance-title" className="oi-heading text-sm font-extrabold inline-flex items-center gap-1.5 text-red-900 dark:text-red-100">
          <ShieldAlert className="h-4 w-4 text-critical" aria-hidden="true" /> {c.safetyGuidance}
        </h2>
        <button type="button" onClick={() => speak(steps, lang)} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 min-h-[32px] text-[11px] font-semibold hover:border-teal">
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> {c.readAloud}
        </button>
      </div>
      <ol className="space-y-1.5">
        {steps.map((s, i) => {
          const on = done.has(i);
          return (
            <li key={s}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(i)}
                className="w-full flex items-center gap-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-red-100 dark:border-red-950 px-2.5 py-2 text-left"
              >
                <span className={`h-5 w-5 shrink-0 rounded-full flex items-center justify-center text-[11px] font-extrabold border ${on ? "bg-verified border-verified text-white" : "border-critical text-critical"}`}>
                  {on ? <Check className="h-3 w-3" aria-hidden="true" /> : i + 1}
                </span>
                <span className={`text-xs sm:text-[13px] leading-snug font-medium ${on ? "line-through text-[var(--lb-muted)]" : ""}`}>{s}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="text-[11px] text-slate-600 dark:text-slate-300">
        {source === "engine"
          ? lang === "hi" ? "स्रोत: नियतात्मक सुरक्षा इंजन (AI नहीं)।" : "Source: deterministic safety engine (not AI)."
          : lang === "hi" ? "स्रोत: संग्रहीत मार्गदर्शन (इसमें AI-सुझाए कदम हो सकते हैं)।" : "Source: stored guidance (may include AI-suggested steps)."}{" "}
        {lang === "hi" ? "यह चिकित्सीय निदान नहीं है।" : "This is not a medical diagnosis."}
      </p>
    </section>
  );
}

/* ---------------------------------------------------------------- structured intelligence */

export function StructuredIntelligenceGrid({
  lang,
  incident,
  assessment,
  peopleTotal,
}: {
  lang: Lang;
  incident: IncidentRecord;
  assessment: Assessment;
  peopleTotal: number | null;
}) {
  const c = COPY[lang];
  const pr = priorityStyle(assessment.effective);
  const PIcon = pr.icon;
  const Cat = incident.category === "disaster" ? Waves : incident.category === "medical" ? HeartPulse : Flame;
  const hasLoc = incident.location && incident.location !== "Not specified";
  const missing = incident.missingInformation;
  const conflicts = incident.contradictions.length;

  const tile = (icon: React.ReactNode, label: string, value: React.ReactNode, wide = false) => (
    <div className={`rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5 flex items-start gap-2.5 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="h-7 w-7 shrink-0 rounded-lg bg-ice text-teal dark:bg-teal-950/50 flex items-center justify-center">{icon}</span>
      <div className="min-w-0">
        <dt className="text-[10px] font-bold uppercase tracking-wider text-[var(--lb-muted)]">{label}</dt>
        <dd className="text-xs font-bold break-words">{value}</dd>
      </div>
    </div>
  );

  return (
    <section aria-labelledby="oi-structured-title" className="oi-card p-3.5 space-y-2.5">
      <h2 id="oi-structured-title" className="oi-heading text-sm font-bold inline-flex items-center gap-2">
        <Layers className="h-4 w-4 text-teal" aria-hidden="true" /> {c.structured}
      </h2>

      <div className={`rounded-xl border p-3 flex flex-wrap items-start gap-3 ${pr.chip}`}>
        <PIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">{c.riskAssessment}</p>
          <p className="oi-heading text-lg font-extrabold leading-none">{pr.label}</p>
          {assessment.signals.length > 0 && (
            <div className="mt-2">
              <p className="text-xs font-bold">{c.whyRisk}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {assessment.signals.map((s) => (
                  <li key={s} className="rounded-full bg-white/70 dark:bg-slate-900/50 border border-current/20 px-2.5 py-0.5 text-[11px] font-semibold">{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <dl className="grid sm:grid-cols-2 gap-3">
        {tile(<Cat className="h-4 w-4" />, lang === "hi" ? "घटना श्रेणी" : "Incident category", <span className="capitalize">{incident.category.replace("_", " ")}</span>)}
        {tile(<MapPin className="h-4 w-4" />, c.reportedLocation, hasLoc ? `${incident.location}${incident.locationConfirmed ? "" : ` · ${c.locationUnconfirmed}`}` : c.notReported)}
        {tile(<Users className="h-4 w-4" />, c.peopleAffected, peopleTotal !== null ? String(peopleTotal) : c.notReported)}
        {tile(<Target className="h-4 w-4" />, c.humanIntent, incident.detectedIntent)}
        {tile(
          <ClipboardList className="h-4 w-4" />,
          lang === "hi" ? "अनुपस्थित जानकारी" : "Missing information",
          missing.length ? <ul className="list-disc pl-4 font-medium">{missing.map((m) => <li key={m}>{m.replace(/_/g, " ")}</li>)}</ul> : lang === "hi" ? "कोई नहीं बताई गई" : "None flagged",
        )}
        {tile(<AlertTriangle className="h-4 w-4" />, lang === "hi" ? "विरोधाभास" : "Contradictions", conflicts ? `${conflicts} unresolved` : lang === "hi" ? "कोई नहीं मिला" : "None found")}
      </dl>

      <details className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-4 py-3 text-sm">
        <summary className="cursor-pointer font-semibold inline-flex items-center gap-2 min-h-[32px]">
          <Cpu className="h-4 w-4 text-[var(--lb-muted)]" aria-hidden="true" /> {lang === "hi" ? "प्रोसेसिंग विवरण" : "Processing details"}
        </summary>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          <dt className="text-[var(--lb-muted)]">Latency</dt>
          <dd className="oi-mono font-semibold">{(incident.processingMs / 1000).toFixed(2)} seconds</dd>
          <dt className="text-[var(--lb-muted)]">Engine</dt>
          <dd className="font-semibold">{incident.aiStatus === "ok" ? "Gemini + rules" : "Rules only"}</dd>
          <dt className="text-[var(--lb-muted)]">Incident ID</dt>
          <dd className="oi-mono font-semibold">{incident.id}</dd>
          <dt className="text-[var(--lb-muted)]">Stored priority</dt>
          <dd className="font-semibold">{assessment.stored.toUpperCase()}</dd>
        </dl>
      </details>
    </section>
  );
}
