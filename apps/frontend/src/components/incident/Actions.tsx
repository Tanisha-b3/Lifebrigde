import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CircleHelp,
  Clock,
  Copy as CopyIcon,
  FileText,
  Info,
  LifeBuoy,
  ListChecks,
  MapPin,
  ShieldCheck,
  X,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { IncidentAction, IncidentRecord } from "../../types/incident";
import { COPY } from "./copy";
import { EmergencyAssistanceControl } from "./Header";
import {
  ACTION_META,
  ACTION_STATUS,
  actionLabel,
  evidenceLabel,
  factLabel,
  relatedFactsForAction,
  type ReportedSignals,
} from "./signals";
import { useDialog } from "./useDialog";

type Lang = "en" | "hi";

const TYPE_ICON: Record<string, LucideIcon> = {
  rescue_request: LifeBuoy,
  generate_handover: FileText,
  share_location: MapPin,
  find_facility: ListChecks,
  emergency_call: AlertTriangle,
};

const TONE: Record<string, string> = {
  amber: "bg-amber-400/15 text-amber-200 border-amber-300/40",
  teal: "bg-electric/15 text-electric border-electric/40",
  green: "bg-emerald-400/15 text-emerald-200 border-emerald-300/40",
  red: "bg-red-400/15 text-red-200 border-red-300/40",
  slate: "bg-white/10 text-slate-200 border-white/20",
};
const TONE_ICON: Record<string, LucideIcon> = { amber: Clock, teal: Zap, green: Check, red: XCircle, slate: CircleHelp };

/* ---------------------------------------------------------------- card */

export function ResponseActionCard({
  canApprove = false,
  lang,
  action,
  index,
  selected,
  related,
  supportingFacts,
  evidenceRefs,
  busy,
  onSelect,
  onPrimary,
}: {
  canApprove?: boolean;
  lang: Lang;
  action: IncidentAction;
  index: number;
  selected: boolean;
  related: boolean;
  supportingFacts: string[];
  evidenceRefs: string[];
  busy: boolean;
  onSelect: () => void;
  onPrimary: () => void;
}) {
  const meta = ACTION_META[action.type];
  const status = ACTION_STATUS[action.status];
  const Icon = TYPE_ICON[action.type] ?? Zap;
  const StatusIcon = TONE_ICON[status.tone] ?? Zap;
  const done = action.status === "prepared" || action.status === "completed" || action.status === "approved";
  const disabled = busy || action.status === "executing" || action.status === "unavailable";
  const cta = busy ? (lang === "hi" ? "तैयार हो रहा है…" : "Preparing…") : action.sensitive ? (lang === "hi" ? "समीक्षा करें और अनुमोदित करें" : meta?.sensitiveVerb ?? "Review & Approve") : meta?.verb ?? "Prepare Action";

  return (
    <li id={`action-${action.id}`}>
      <div
        className={`oi-trace rounded-xl border p-3 space-y-2 ${
          selected ? "border-electric bg-white/10 ring-2 ring-electric/60 oi-flash" : related ? "border-electric/50 bg-white/[0.07]" : "border-white/10 bg-white/5"
        }`}
      >
        <button type="button" aria-pressed={selected} onClick={onSelect} className="w-full text-left space-y-1.5 min-h-[38px]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="oi-mono text-xs font-bold text-electric/90">{String(index + 1).padStart(2, "0")}</span>
              <span className="h-7 w-7 shrink-0 rounded-lg bg-electric/15 text-electric flex items-center justify-center">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="oi-heading text-sm font-bold leading-tight">{lang === "hi" ? meta?.hi ?? action.title : meta?.title ?? action.title}</span>
            </div>
            <span className="oi-mono text-[10px] text-slate-400 shrink-0">{actionLabel(index)} · P{action.priority}</span>
          </div>
          <p className="text-xs text-slate-300 leading-snug">{action.reason}</p>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${TONE[status.tone]}`}>
            <StatusIcon className="h-3 w-3" aria-hidden="true" /> {lang === "hi" ? status.hi : status.label}
          </span>
          {action.sensitive && <span className="rounded-full border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-slate-300">{lang === "hi" ? "मानव अनुमोदन आवश्यक" : "Needs human approval"}</span>}
        </div>

        {selected && (
          <div className="rounded-xl bg-black/20 border border-white/10 p-3 text-xs space-y-1.5">
            <p className="font-bold text-electric">{lang === "hi" ? "सहायक जानकारी" : "Supporting information"}</p>
            <p className="text-slate-300">
              {lang === "hi" ? "साक्ष्य" : "Evidence"}: <span className="oi-mono">{evidenceRefs.join(", ") || "—"}</span>
            </p>
            <p className="text-slate-300">
              {lang === "hi" ? "संभावित तथ्य" : "Likely facts"}: <span className="oi-mono">{supportingFacts.join(", ") || "—"}</span>
            </p>
            <p className="text-slate-400 flex items-start gap-1.5">
              <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              {lang === "hi"
                ? "विश्लेषण कार्रवाई को पूरी घटना से जोड़ता है। तथ्य-स्तर के संबंध आपके ब्राउज़र में कीवर्ड से अनुमानित हैं।"
                : "The analysis ties each action to the whole incident. Fact-level links are inferred by keyword in your browser."}
            </p>
          </div>
        )}

        {done ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === "hi" ? "तैयार — मैन्युअल रूप से साझा करें" : "Prepared — ready for you to share manually"}
          </p>
        ) : !canApprove ? (
          <p className="text-xs text-slate-300">Only responders can approve and prepare this action.</p>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={onPrimary}
            className={`w-full rounded-xl min-h-[48px] px-4 text-sm font-bold disabled:opacity-60 ${
              action.sensitive ? "oi-grad-primary text-white hover:brightness-110" : "bg-white text-midnight hover:bg-slate-100"
            }`}
          >
            {cta}
          </button>
        )}
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------- panel */

export function ResponseActionPanel({
  canApprove = false,
  lang,
  incident,
  selectedActionId,
  relatedActionIds,
  busyId,
  onSelect,
  onPrimary,
  className = "",
}: {
  canApprove?: boolean;
  lang: Lang;
  incident: IncidentRecord;
  selectedActionId: string | null;
  relatedActionIds: Set<string>;
  busyId: string | null;
  onSelect: (id: string) => void;
  onPrimary: (action: IncidentAction) => void;
  className?: string;
}) {
  const c = COPY[lang];
  // Calling emergency services never needs approval, so the always-available control replaces that card.
  const actions = incident.actions.filter((a) => a.type !== "emergency_call");
  return (
    <section id="oi-action-panel" aria-labelledby="oi-actions-title" className={`oi-grad-dark text-white rounded-2xl p-5 space-y-4 shadow-[0_24px_60px_-28px_rgba(8,28,44,0.9)] ${className}`}>
      <div className="flex items-center gap-3">
        <span className="h-10 w-10 rounded-xl bg-electric/15 text-electric flex items-center justify-center"><Zap className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <h2 id="oi-actions-title" className="oi-heading text-base font-extrabold leading-tight">{c.actionCenter}</h2>
          <p className="text-xs text-slate-300">{c.actionSub}</p>
        </div>
      </div>

      <p className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-slate-300 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 shrink-0 text-electric" aria-hidden="true" /> {c.actionDisclaimer}
      </p>

      <EmergencyAssistanceControl c={c} className="w-full" />

      <ol className="flex flex-wrap gap-3 [&>li]:flex-1 [&>li]:min-w-[260px] [&>li>*]:h-full">
        {actions.map((a, i) => {
          const facts = relatedFactsForAction(a, incident.facts);
          return (
            <ResponseActionCard
              key={a.id}
              lang={lang}
              action={a}
              index={i}
              selected={selectedActionId === a.id}
              related={relatedActionIds.has(a.id)}
              supportingFacts={facts.map((f) => factLabel(incident.facts.indexOf(f)))}
              evidenceRefs={incident.evidence
                .filter((e) => a.supportingEvidence.some((s) => s === e.title))
                .map((e) => evidenceLabel(incident.evidence.indexOf(e)))}
              busy={busyId === a.id}
              onSelect={() => onSelect(a.id)}
              onPrimary={() => onPrimary(a)}
              canApprove={canApprove}
            />
          );
        })}
      </ol>
      {actions.length === 0 && <p className="text-sm text-slate-300">{lang === "hi" ? "कोई कार्रवाई अनुशंसित नहीं।" : "No actions recommended."}</p>}
    </section>
  );
}

/* ---------------------------------------------------------------- approval modal */

export function preparedMessage(incident: IncidentRecord, signals: ReportedSignals, action: IncidentAction): string {
  const lines: string[] = [];
  const hasLoc = incident.location && incident.location !== "Not specified";
  if (action.type === "share_location") {
    lines.push(`Incident ${incident.id}`);
    lines.push(`Reported location: ${hasLoc ? incident.location : "Not reported"}${incident.locationConfirmed ? " (confirmed by user)" : " (NOT yet confirmed)"}`);
    return lines.join("\n");
  }
  lines.push(`${action.type === "rescue_request" ? "RESCUE REQUEST" : "INCIDENT HANDOVER"} — ${incident.id}`);
  lines.push(`Reported location: ${hasLoc ? incident.location : "Not reported"}${incident.locationConfirmed ? "" : " (not yet confirmed)"}`);
  lines.push(`Situation (user reported): ${incident.summary}`);
  if (signals.waterLevel) lines.push(`Reported water level: ${signals.waterLevel}`);
  if (signals.floor) lines.push(`Reported floor: ${signals.floor}`);
  if (signals.people.total !== null) {
    const p = signals.people;
    const parts = [p.elderly !== null && `${p.elderly} elderly`, p.infants !== null && `${p.infants} infant`, p.children !== null && `${p.children} children`, p.adults !== null && `${p.adults} adults`].filter(Boolean);
    lines.push(`People reported: ${p.total}${parts.length ? ` (${parts.join(", ")})` : ""}`);
  }
  if (signals.power) lines.push(`Electricity: reported ${signals.power.toLowerCase()}`);
  lines.push("Status: unverified user report. Not confirmed by an official source.");
  return lines.join("\n");
}

const WHAT: Record<string, string> = {
  rescue_request: "Prepares a structured rescue request containing the information below, ready for you to send to emergency responders.",
  generate_handover: "Prepares a handover brief of the reported hazards and affected people for responders.",
  share_location: "Prepares the incident location so you can share it with responders.",
  find_facility: "Prepares a lookup of nearby facilities to confirm by phone.",
};
const RECIPIENT: Record<string, string> = {
  rescue_request: "Emergency responders — you choose how to send it (e.g. call 112 or 1078)",
  generate_handover: "Receiving rescue or medical teams — shared by you",
  share_location: "Responders or trusted contacts — shared by you",
  find_facility: "You (for calling a facility)",
};

export function ActionApprovalModal({
  lang,
  action,
  index,
  incident,
  signals,
  onClose,
  onApprove,
}: {
  lang: Lang;
  action: IncidentAction;
  index: number;
  incident: IncidentRecord;
  signals: ReportedSignals;
  onClose: () => void;
  onApprove: () => void;
}) {
  const c = COPY[lang];
  const ref = useDialog<HTMLDivElement>(onClose);
  const meta = ACTION_META[action.type];
  const [message, setMessage] = useState(() => preparedMessage(incident, signals, action));
  const [ack, setAck] = useState(false);
  const [copied, setCopied] = useState(false);
  const facts = useMemo(() => relatedFactsForAction(action, incident.facts), [action, incident.facts]);
  const hasLoc = incident.location && incident.location !== "Not specified";

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* text stays selectable */
    }
  }

  const row = (label: string, body: React.ReactNode) => (
    <div className="grid sm:grid-cols-[160px,1fr] gap-1 sm:gap-4 py-3 border-b border-[var(--lb-border)] last:border-0">
      <dt className="text-xs font-bold uppercase tracking-wide text-[var(--lb-muted)]">{label}</dt>
      <dd className="text-sm leading-relaxed">{body}</dd>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="oi-approve-title"
        className="oi-card w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-b-none sm:rounded-b-2xl p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="oi-mono text-[11px] font-semibold text-teal">{actionLabel(index)} · {incident.id}</p>
            <h2 id="oi-approve-title" className="oi-heading text-xl font-extrabold">{meta?.title ?? action.title} — {lang === "hi" ? "समीक्षा" : "review"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-11 w-11 rounded-full flex items-center justify-center hover:bg-[var(--lb-bg)]"><X className="h-5 w-5" /></button>
        </div>

        <dl>
          {row("What it will do", WHAT[action.type] ?? action.reason)}
          {row("Why recommended", action.reason)}
          {row(
            "Supporting evidence",
            <ul className="space-y-1">
              {incident.evidence.map((e, i) => (
                <li key={e.id}><span className="oi-mono text-xs text-teal font-semibold">{evidenceLabel(i)}</span> {e.title}</li>
              ))}
              {facts.length > 0 && <li className="text-xs text-[var(--lb-muted)]">Likely supporting facts (inferred): {facts.map((f) => factLabel(incident.facts.indexOf(f))).join(", ")}</li>}
            </ul>,
          )}
          {row("Information to be shared", `${hasLoc ? incident.location : "Location not reported"}${incident.locationConfirmed ? "" : " (unconfirmed)"}; summary of the report; reported hazards and people counts. Nothing else.`)}
          {row("Intended recipient", RECIPIENT[action.type] ?? "You")}
          {row(
            "Integration availability",
            <span className="inline-flex items-start gap-1.5"><AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-warning" aria-hidden="true" />No emergency-service integration is connected. LifeBridge prepares this for manual sharing; nothing is sent automatically.</span>,
          )}
          {row("Expected outcome", "The action is marked approved and prepared. No rescue team is dispatched and no service is contacted by this approval.")}
        </dl>

        <div className="space-y-2">
          <label htmlFor="oi-prepared-msg" className="text-xs font-bold uppercase tracking-wide text-[var(--lb-muted)]">Prepared message — correct any detail before you use it</label>
          <textarea
            id="oi-prepared-msg"
            data-autofocus
            rows={7}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 text-sm oi-mono"
          />
          <p className="text-xs text-[var(--lb-muted)] flex items-start gap-1.5">
            <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            Your edits change this prepared message only. The approval record stores the approval, not the edited text, so copy it before you close this window.
          </p>
          <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] px-3 min-h-[44px] text-xs font-semibold hover:border-teal">
            {copied ? <Check className="h-3.5 w-3.5 text-verified" /> : <CopyIcon className="h-3.5 w-3.5" />} {copied ? c.copied : "Copy prepared message"}
          </button>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-[var(--lb-border)] p-3 cursor-pointer">
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-1 h-5 w-5" />
          <span className="text-sm">I understand this only prepares the request. I must send it to responders myself, and I can call 112 at any time without approval.</span>
        </label>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-xl border border-[var(--lb-border)] px-5 min-h-[48px] text-sm font-semibold hover:border-teal">Cancel</button>
          <button type="button" disabled={!ack} onClick={onApprove} className="rounded-xl oi-grad-primary text-white px-5 min-h-[48px] text-sm font-bold disabled:opacity-50 hover:brightness-110">
            Approve &amp; prepare
          </button>
        </div>
      </div>
    </div>
  );
}
