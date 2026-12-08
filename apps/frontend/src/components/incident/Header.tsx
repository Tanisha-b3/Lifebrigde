import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Copy as CopyIcon,
  Download,
  Flame,
  HeartPulse,
  MapPin,
  PhoneCall,
  Share2,
  ShieldAlert,
  Smartphone,
  Waves,
  X,
  Zap,
} from "lucide-react";
import type { Priority } from "@lifebridge/shared";
import type { IncidentRecord } from "../../types/incident";
import { VerificationBadge } from "../StatusBadges";
import { COPY, fill, type Copy } from "./copy";
import type { Assessment } from "./signals";

const HELPLINES = [
  { number: "112", label: "All emergencies" },
  { number: "108", label: "Ambulance" },
  { number: "100", label: "Police" },
  { number: "101", label: "Fire" },
  { number: "1078", label: "Disaster management" },
];

/** tel: links only work on devices with a dialer. */
export function canPlaceCalls(): boolean {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function priorityStyle(p: Priority) {
  if (p === "urgent") return { label: "URGENT", chip: "bg-red-50 text-critical border-red-200 dark:bg-red-950/50 dark:border-red-900", icon: ShieldAlert };
  if (p === "high") return { label: "HIGH", chip: "bg-amber-50 text-warning border-amber-200 dark:bg-amber-950/50 dark:border-amber-900", icon: AlertTriangle };
  return { label: "ROUTINE", chip: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200", icon: Clock };
}

/* ---------------------------------------------------------------- emergency assistance */

export function EmergencyCallDialog({ c, onClose }: { c: Copy; onClose: () => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(n: string) {
    try {
      await navigator.clipboard.writeText(n);
      setCopied(n);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* the number stays visible */
    }
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="oi-call-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white text-black p-6 space-y-4 shadow-card"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-red-50 text-critical flex items-center justify-center">
              <Smartphone className="h-6 w-6" />
            </span>
            <div>
              <h2 id="oi-call-title" className="oi-heading text-base font-bold leading-tight">{c.callFromPhone}</h2>
              <p className="text-xs text-slate-600">{c.cantCall}</p>
            </div>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className="h-10 w-10 rounded-full flex items-center justify-center text-black hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="space-y-2">
          {HELPLINES.map((h) => (
            <li key={h.number} className="flex items-center justify-between rounded-xl border border-slate-300 px-4 py-2.5">
              <div>
                <div className="oi-mono text-xl font-extrabold text-critical leading-none">{h.number}</div>
                <div className="text-xs text-slate-600 mt-1">{h.label}</div>
              </div>
              <button type="button" onClick={() => copy(h.number)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-400 bg-slate-50 text-black px-3 min-h-[40px] text-xs font-semibold hover:border-teal">
                {copied === h.number ? <Check className="h-3.5 w-3.5 text-verified" /> : <CopyIcon className="h-3.5 w-3.5" />}
                {copied === h.number ? c.copied : c.copy}
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-600">{c.dialInstructions}</p>
      </div>
    </div>
  );
}

/** Always available. Never claims a call was placed: the browser only hands the number to the dialer. */
export function EmergencyAssistanceControl({
  c,
  variant = "solid",
  className = "",
}: {
  c: Copy;
  variant?: "solid" | "outline";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <a
        href="tel:112"
        onClick={(e) => {
          if (!canPlaceCalls()) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-[48px] text-sm font-bold transition-colors ${
          variant === "solid"
            ? "bg-critical text-white shadow-[0_10px_24px_-12px_rgba(220,38,38,0.8)] hover:bg-red-700"
            : "border-2 border-critical text-critical hover:bg-red-50 dark:hover:bg-red-950/40"
        } ${className}`}
      >
        <PhoneCall className="h-4 w-4" aria-hidden="true" />
        <span>{c.emergencyCta}</span>
      </a>
      {open && <EmergencyCallDialog c={c} onClose={() => setOpen(false)} />}
    </>
  );
}

/* ---------------------------------------------------------------- header */

interface HeaderProps {
  lang: "en" | "hi";
  incident: IncidentRecord;
  title: string;
  assessment: Assessment;
  onBack: () => void;
  onShare: () => void;
  onExport: () => void;
  onOpenActions: () => void;
  onConfirmLocation: () => void;
  /** The incident location is still unconfirmed. */
  needsConfirm: boolean;
}

export function IncidentCommandHeader({ lang, incident, title, assessment, needsConfirm, onBack, onShare, onExport, onOpenActions, onConfirmLocation }: HeaderProps) {
  const c = COPY[lang];
  const pr = priorityStyle(assessment.effective);
  const PIcon = pr.icon;
  const created = Date.parse(incident.createdAt);
  const Cat = incident.category === "disaster" ? Waves : incident.category === "medical" ? HeartPulse : Flame;
  const hasLocation = incident.location && incident.location !== "Not specified";

  return (
    <header className="oi-grad-dark text-white rounded-2xl p-4 shadow-[0_18px_42px_-24px_rgba(8,28,44,0.85)] relative overflow-hidden">
      <div className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-electric/10 blur-3xl" aria-hidden="true" />
      <div className="relative space-y-2.5">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Incidents</span>
          <ChevronRight className="h-3 w-3" />
          <span className="oi-mono">{incident.id}</span>
        </button>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <p className="oi-mono text-[10px] tracking-widest text-electric">
              {c.intelligence.toUpperCase()} / {incident.id}
            </p>
            <h1 className="oi-heading text-xl sm:text-2xl font-extrabold leading-tight">{title}</h1>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold capitalize">
                <Cat className="h-3.5 w-3.5 text-electric" /> {incident.category.replace("_", " ")}
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${pr.chip}`}>
                <PIcon className="h-3.5 w-3.5" aria-hidden="true" /> {pr.label}
              </span>
              <span className="[&_*]:!border-transparent"><VerificationBadge status={incident.verificationSummary} /></span>
              {Number.isFinite(created) && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                  <Clock className="h-3.5 w-3.5" />
                  <time dateTime={incident.createdAt}>{new Date(created).toLocaleString()}</time>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-sm" title={c.notYourLocation}>
                <MapPin className="h-4 w-4 text-electric" aria-hidden="true" />
                <span className="text-slate-300">{c.reportedLocation}:</span>
                <strong className="font-semibold">{hasLocation ? incident.location : c.notReported}</strong>
              </span>
              {hasLocation && needsConfirm && (
                <button
                  type="button"
                  onClick={onConfirmLocation}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 text-midnight px-3.5 min-h-[36px] text-xs font-bold hover:bg-amber-300"
                >
                  <MapPin className="h-3.5 w-3.5" /> {c.confirmLocation}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onShare} className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3 min-h-[38px] text-xs font-semibold hover:bg-white/10">
              <Share2 className="h-3.5 w-3.5" /> {c.share}
            </button>
            <button type="button" onClick={onExport} className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3 min-h-[38px] text-xs font-semibold hover:bg-white/10">
              <Download className="h-3.5 w-3.5" /> {c.export}
            </button>
            <button type="button" onClick={onOpenActions} className="inline-flex items-center gap-1.5 rounded-xl oi-grad-primary px-3.5 min-h-[38px] text-xs font-bold shadow-card hover:brightness-110">
              <Zap className="h-3.5 w-3.5" /> {c.openActions}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- safety banner */

export function CriticalSafetyBanner({ lang, assessment, summaryLine }: { lang: "en" | "hi"; assessment: Assessment; summaryLine: string }) {
  const c = COPY[lang];
  if (assessment.effective === "routine" && !assessment.mismatch) return null;
  const urgent = assessment.effective === "urgent";
  return (
    <section
      aria-labelledby="oi-safety-title"
      className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3 ${
        urgent ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30" : "border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className={`h-11 w-11 shrink-0 rounded-xl flex items-center justify-center text-white ${urgent ? "bg-critical" : "bg-warning"}`}>
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="oi-safety-title" className={`oi-heading text-base font-extrabold ${urgent ? "text-red-900 dark:text-red-100" : "text-amber-900 dark:text-amber-100"}`}>
              {c.safetyTitle} · {priorityStyle(assessment.effective).label}
            </h2>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{summaryLine}</p>
          </div>
        </div>
        <EmergencyAssistanceControl c={c} />
      </div>

      {assessment.mismatch && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-red-200 dark:border-red-900 px-3 py-2 text-sm font-semibold text-red-900 dark:text-red-100">
          <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {c.mismatchTitle}. {fill(c.mismatchBody, { stored: assessment.stored.toUpperCase(), now: assessment.effective.toUpperCase() })}
          </span>
        </p>
      )}
      <p className="text-xs text-slate-600 dark:text-slate-300">{c.emergencyNote}</p>
    </section>
  );
}
