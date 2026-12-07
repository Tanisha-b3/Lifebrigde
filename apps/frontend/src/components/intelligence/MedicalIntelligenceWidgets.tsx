import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  HeartPulse,
  MapPin,
  PhoneCall,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRound,
} from "lucide-react";
import type { IncidentRecord } from "../../types/incident";
import { PriorityBadge, VerificationBadge } from "../StatusBadges";

/* ── 13. Medical Incident Selector ────────────────────────────────────────── */
export function MedicalIncidentSelector({
  incidents,
  selected,
  onSelect,
  onOpenIncident,
}: {
  incidents: IncidentRecord[];
  selected: IncidentRecord;
  onSelect: (id: string) => void;
  onOpenIncident: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    if (!query.trim()) return incidents;
    const q = query.toLowerCase();
    return incidents.filter(
      (i) =>
        i.id.toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q),
    );
  }, [incidents, query]);

  return (
    <div className="lb-card p-4 space-y-3 shadow-subtle">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-brand">{selected.id}</span>
            <span className="rounded-full bg-[#E0F7FA] dark:bg-[#0D2B3E] px-2.5 py-0.5 text-[11px] font-semibold text-brand capitalize">
              {selected.category.replace("_", " ")}
            </span>
            <PriorityBadge priority={selected.priority} />
            <VerificationBadge status={selected.verificationSummary} />
          </div>
          <h2 className="text-sm sm:text-base font-bold text-[var(--lb-text)] truncate">
            {selected.title}
          </h2>
          <div className="flex items-center gap-1.5 text-xs text-[var(--lb-muted)]">
            <MapPin className="h-3.5 w-3.5 text-brand shrink-0" aria-hidden="true" />
            <span className="truncate">Location: {selected.location}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--lb-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medical cases…"
              aria-label="Search medical incidents"
              className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] pl-7 pr-2.5 py-1.5 text-xs w-44 focus:border-brand outline-none"
            />
          </div>
          <select
            aria-label="Select medical incident"
            value={selected.id}
            onChange={(e) => onSelect(e.target.value)}
            className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 py-1.5 text-xs font-semibold max-w-[230px]"
          >
            {filtered.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id} — {m.title.slice(0, 34)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onOpenIncident(selected.id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <span>View Full Incident</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── 15. Clinical Safety Banner ───────────────────────────────────────────── */
export function ClinicalSafetyBanner({ priority }: { priority: IncidentRecord["priority"] }) {
  if (priority === "routine") return null;
  const urgent = priority === "urgent";
  return (
    <div
      role="status"
      className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
        urgent
          ? "border-red-200 bg-red-50/85 text-critical dark:border-red-900/60 dark:bg-red-950/30"
          : "border-amber-200 bg-amber-50/85 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-bold">Prompt professional evaluation required.</span>{" "}
          <span>
            Information below is non-diagnostic and based on user-reported signals — LifeBridge AI never generates medical diagnoses or prescriptions.
          </span>
        </div>
      </div>
      <a
        href="tel:108"
        className="inline-flex items-center gap-1.5 rounded-xl bg-critical px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 shrink-0"
      >
        <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Dial 108</span>
      </a>
    </div>
  );
}

/* ── 17. Reported Patient Condition Card ──────────────────────────────────── */
export function ClinicalObservationCard({ incident }: { incident: IncidentRecord }) {
  const reportedFacts = incident.facts.slice(0, 5);
  return (
    <section className="lb-card p-4 space-y-3 shadow-subtle">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Stethoscope className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>Reported Patient Condition</span>
        </h3>
        <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-semibold text-warning dark:bg-amber-950/40">
          User-reported
        </span>
      </div>

      {reportedFacts.length === 0 ? (
        <p className="text-xs text-[var(--lb-muted)]">{incident.summary}</p>
      ) : (
        <ul className="space-y-2">
          {reportedFacts.map((f) => (
            <li
              key={f.id}
              className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5 flex items-start justify-between gap-2 text-xs"
            >
              <span className="font-medium text-[var(--lb-text)]">{f.fact}</span>
              <span className="shrink-0 text-[10px] text-[var(--lb-muted)]">Source: {f.source}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] text-[var(--lb-muted)] border-t border-[var(--lb-border)] pt-2">
        User-reported observations (such as consciousness) are not proof of clinical stability and do not replace vital sign assessment by a clinician.
      </p>
    </section>
  );
}

/* ── 18. Missing Information Panel ────────────────────────────────────────── */
export function MissingInformationPanel({
  incident,
  onOpenIncident,
}: {
  incident: IncidentRecord;
  onOpenIncident: (id: string) => void;
}) {
  const ageVal = incident.extraction?.age != null ? String(incident.extraction.age) : null;
  const historyVal = incident.extraction?.medical_history.length ? incident.extraction.medical_history.join(", ") : null;
  const medsVal = incident.extraction?.medications.length ? incident.extraction.medications.join(", ") : null;

  const fields = [
    { label: "Patient age", value: ageVal },
    { label: "Medical history", value: historyVal },
    { label: "Medications", value: medsVal },
  ];

  return (
    <section className="lb-card p-4 space-y-3 shadow-subtle">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">Information Completeness</h3>
        <button
          type="button"
          onClick={() => onOpenIncident(incident.id)}
          className="text-xs font-semibold text-brand hover:underline"
        >
          Add / Edit Info
        </button>
      </div>

      <dl className="divide-y divide-[var(--lb-border)] text-xs">
        {fields.map((f) => (
          <div key={f.label} className="py-2 flex items-center justify-between gap-2">
            <dt className="text-[var(--lb-muted)] font-medium">{f.label}</dt>
            <dd>
              {f.value ? (
                <span className="font-semibold text-[var(--lb-text)]">{f.value}</span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-warning dark:bg-amber-950/40">
                  Not reported
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <p className="text-[11px] text-[var(--lb-muted)]">
        Collecting missing details must never delay urgent professional medical assistance.
      </p>
    </section>
  );
}

/* ── 19. Non-Diagnostic AI Insights Card ──────────────────────────────────── */
export function MedicalInsightsCard({
  incident,
  onOpenIncident,
}: {
  incident: IncidentRecord;
  onOpenIncident: (id: string) => void;
}) {
  const insights = [
    incident.missingInformation.length > 0
      ? "Important patient information is missing."
      : null,
    !incident.extraction?.age || !incident.extraction?.medical_history.length || !incident.extraction?.medications.length
      ? "Age, medical history and medications are still needed."
      : null,
    incident.priority !== "routine"
      ? "Prompt evaluation by a healthcare professional is recommended."
      : "Monitor symptoms and consult a clinician if condition changes.",
  ].filter((x): x is string => Boolean(x));

  return (
    <section className="lb-card p-4 space-y-3 shadow-subtle">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Key insights</span>
          </h3>
          <p className="text-[11px] text-[var(--lb-muted)]">Non-diagnostic assessment</p>
        </div>
        {incident.evidence.length > 0 && (
          <button
            type="button"
            onClick={() => onOpenIncident(incident.id)}
            className="text-[11px] font-semibold text-brand hover:underline"
          >
            Linked evidence ({incident.evidence.length})
          </button>
        )}
      </div>

      <ul className="space-y-2 text-xs">
        {insights.map((line) => (
          <li key={line} className="flex items-start gap-2 rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-2.5">
            <CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── 20. Evidence & Patient Timeline ──────────────────────────────────────── */
export function PatientTimeline({ incident }: { incident: IncidentRecord }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section className="lb-card p-4 space-y-3 shadow-subtle">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>Evidence &amp; Patient Timeline</span>
        </h3>
        <span className="text-[11px] text-[var(--lb-muted)]">
          {incident.evidence.length} {incident.evidence.length === 1 ? "item" : "items"}
        </span>
      </div>

      {incident.evidence.length === 0 ? (
        <p className="text-xs text-[var(--lb-muted)]">No evidence items attached to this case yet.</p>
      ) : (
        <ol className="relative border-l border-[var(--lb-border)] ml-2 pl-4 space-y-3">
          {incident.evidence.map((ev) => {
            const isOpen = expandedId === ev.id;
            return (
              <li key={ev.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-[var(--lb-card)]" />
                <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold truncate">{ev.title}</div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : ev.id)}
                      className="text-[11px] font-semibold text-brand inline-flex items-center gap-0.5 shrink-0"
                    >
                      <span>{isOpen ? "Hide" : "Inspect"}</span>
                      <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--lb-muted)]">
                    <span>Source: {ev.sourceLabel}</span>
                    <span>·</span>
                    <span>User / document reported</span>
                  </div>
                  {isOpen && ev.content && (
                    <p className="text-xs text-[var(--lb-text)] pt-1 border-t border-[var(--lb-border)]">
                      {ev.content}
                    </p>
                  )}
                  {isOpen && ev.previewUrl && (
                    <img src={ev.previewUrl} alt={ev.title} className="w-full h-32 object-cover rounded-lg mt-1" />
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/* ── 16. Patient Overview (3-column / 2-column responsive) ────────────────── */
export function PatientOverview({
  incident,
  onOpenIncident,
  onGenerateHandover,
}: {
  incident: IncidentRecord;
  onOpenIncident: (id: string) => void;
  onGenerateHandover: () => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-start">
      {/* Left Column: Patient Profile */}
      <div className="xl:col-span-3 space-y-4">
        <section className="lb-card p-4 space-y-3 shadow-subtle">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-[#E0F7FA] dark:bg-[#0D2B3E] text-brand flex items-center justify-center shrink-0">
              <UserRound className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">{incident.peopleAffected}</div>
              <div className="text-[11px] text-[var(--lb-muted)] truncate">{incident.location}</div>
            </div>
          </div>

          <dl className="divide-y divide-[var(--lb-border)] text-xs">
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-[var(--lb-muted)] flex items-center gap-1"><UserRound className="h-3.5 w-3.5" /> Age</dt>
              <dd className="font-semibold">{incident.extraction?.age ?? "Not reported"}</dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-[var(--lb-muted)] flex items-center gap-1"><FileText className="h-3.5 w-3.5" /> History</dt>
              <dd className="font-semibold text-right">
                {incident.extraction?.medical_history.length ? incident.extraction.medical_history.join(", ") : "Not reported"}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-[var(--lb-muted)] flex items-center gap-1"><Pill className="h-3.5 w-3.5" /> Medications</dt>
              <dd className="font-semibold text-right">
                {incident.extraction?.medications.length ? incident.extraction.medications.join(", ") : "Not reported"}
              </dd>
            </div>
          </dl>
        </section>

        <MissingInformationPanel incident={incident} onOpenIncident={onOpenIncident} />
      </div>

      {/* Center Column: Clinical Intelligence */}
      <div className="xl:col-span-5 space-y-4">
        <ClinicalObservationCard incident={incident} />
        <PatientTimeline incident={incident} />
      </div>

      {/* Right Column: Care Coordination */}
      <div className="md:col-span-2 xl:col-span-4 space-y-4">
        <MedicalInsightsCard incident={incident} onOpenIncident={onOpenIncident} />

        <div className="rounded-2xl border border-[#13354D] bg-gradient-to-br from-[#081C2C] to-[#0F3446] p-4 text-white space-y-3 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#2DD4BF]">Care Coordination</span>
            <PriorityBadge priority={incident.priority} />
          </div>
          <p className="text-xs text-[#CBD5E1]">
            Prepare a structured, source-tracked medical handover brief for EMS or emergency clinicians.
          </p>
          <button
            type="button"
            onClick={onGenerateHandover}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl lb-gradient-electric px-4 py-2.5 text-xs font-bold text-[#081C2C] hover:opacity-95"
          >
            <span>Generate Handover Report</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── 21. Medical Handover Workspace ───────────────────────────────────────── */
export function HandoverPreview({
  incident,
  handoverText,
  copied,
  onCopy,
  onDownload,
  onOpenIncident,
}: {
  incident: IncidentRecord;
  handoverText: string;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onOpenIncident: (id: string) => void;
}) {
  const [reviewed, setReviewed] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left: Structured Source Inputs */}
      <div className="lg:col-span-5 space-y-3">
        <div className="lb-card p-4 space-y-2.5 shadow-subtle">
          <h3 className="text-sm font-bold">Source Summary for Handover</h3>
          <dl className="divide-y divide-[var(--lb-border)] text-xs">
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-[var(--lb-muted)]">Incident ID</dt>
              <dd className="font-mono font-bold">{incident.id}</dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-[var(--lb-muted)]">Reported Facts</dt>
              <dd className="font-semibold">{incident.facts.length}</dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-[var(--lb-muted)]">Verified Official Facts</dt>
              <dd className="font-semibold">
                {incident.facts.filter((f) => f.detailedStatus === "Verified").length}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-[var(--lb-muted)]">Missing Fields</dt>
              <dd className="font-semibold text-warning">{incident.missingInformation.length}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[#13354D] bg-gradient-to-br from-[#081C2C] to-[#0F3446] p-4 text-white space-y-3">
          <div className="text-xs font-bold text-[#2DD4BF]">External Sharing Gate</div>
          <label className="flex items-start gap-2 text-xs text-[#E0F7FA] cursor-pointer">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
              className="mt-0.5"
            />
            <span>I have reviewed reported vs. verified facts and missing details before sharing externally.</span>
          </label>
          <button
            type="button"
            disabled={!reviewed}
            onClick={() => onOpenIncident(incident.id)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl lb-gradient-electric px-4 py-2.5 text-xs font-bold text-[#081C2C] disabled:opacity-45"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Approve in Action Center →</span>
          </button>
        </div>
      </div>

      {/* Right: Structured Handover Document Preview */}
      <div className="lg:col-span-7 lb-card p-4 space-y-3 shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Structured Medical Handover Preview</h3>
            <p className="text-[11px] text-[var(--lb-muted)]">Distinguishes reported facts, verified status, and missing info</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] px-3 py-1.5 text-xs font-semibold hover:border-brand"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-verified" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>
        <pre className="whitespace-pre-wrap rounded-2xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-4 font-mono text-xs leading-relaxed">
          {handoverText}
        </pre>
      </div>
    </div>
  );
}

/* ── 22. Care Guidance Workspace ──────────────────────────────────────────── */
export function CareGuidancePanel({ incident }: { incident: IncidentRecord }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-8 lb-card p-5 space-y-4 shadow-subtle">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2">
            <HeartPulse className="h-5 w-5 text-brand" aria-hidden="true" />
            <span>Immediate Safety &amp; Care Guidance</span>
          </h3>
          <p className="text-xs text-[var(--lb-muted)] mt-0.5">
            Deterministic safety steps — never diagnostic and never replaces emergency medical care.
          </p>
        </div>

        <ol className="space-y-2.5">
          {incident.immediateGuidance.map((step, idx) => (
            <li
              key={step}
              className="flex items-start gap-3 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3.5 text-sm"
            >
              <span className="h-7 w-7 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <span className="font-medium leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="lg:col-span-4 space-y-3">
        <div className="lb-card p-4 space-y-2.5 shadow-subtle">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--lb-muted)]">
            Emergency Assistance
          </h4>
          <a
            href="tel:108"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-critical px-4 py-3 text-xs font-bold text-white hover:bg-red-700"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>Call Ambulance (108)</span>
          </a>
          <a
            href="tel:112"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-4 py-2.5 text-xs font-bold hover:border-brand"
          >
            <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Call National Emergency (112)</span>
          </a>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          LifeBridge AI does not diagnose conditions or prescribe treatments. Verify all medications with the patient or physical prescription.
        </div>
      </div>
    </div>
  );
}
