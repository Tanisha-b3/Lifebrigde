import {
  Activity,
  AlertTriangle,
  Building2,
  Car,
  Droplets,
  FileText,
  Flame,
  ListChecks,
  Route,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Waves,
  Wind,
  Zap,
  ZapOff,
  type LucideIcon,
} from "lucide-react";
import { COPY } from "./copy";
import type { Metric, MetricIcon } from "./signals";

export type Stage = "evidence" | "facts" | "verified" | "actions";

interface GraphProps {
  lang: "en" | "hi";
  evidenceCount: number;
  factCount: number;
  verifiedCount: number;
  actionCount: number;
  pendingApproval: number;
  traceActive: boolean;
  onSelect: (stage: Stage) => void;
  onClearTrace: () => void;
}

/** Four connected nodes showing how the report became evidence, facts, verification state and actions. */
export function IntelligenceFlowGraph({ lang, evidenceCount, factCount, verifiedCount, actionCount, pendingApproval, traceActive, onSelect, onClearTrace }: GraphProps) {
  const c = COPY[lang];
  const verifiedPct = factCount ? Math.round((verifiedCount / factCount) * 100) : 0;
  const allVerified = factCount > 0 && verifiedCount === factCount;
  const nodes: { stage: Stage; icon: LucideIcon; value: string; label: string; status: string; ring: number; tone: "teal" | "amber" | "green" }[] = [
    { stage: "evidence", icon: FileText, value: String(evidenceCount), label: "Evidence", status: "Received", ring: 100, tone: "teal" },
    { stage: "facts", icon: Sparkles, value: String(factCount), label: "Extracted Facts", status: factCount ? "Source-tagged" : "None yet", ring: factCount ? 100 : 0, tone: "teal" },
    { stage: "verified", icon: ShieldCheck, value: `${verifiedCount}/${factCount}`, label: "Verified", status: allVerified ? "Verified" : verifiedCount === 0 ? "Needs review" : "Partly verified", ring: verifiedPct, tone: allVerified ? "green" : "amber" },
    { stage: "actions", icon: ListChecks, value: String(actionCount), label: "Actions", status: pendingApproval ? `${pendingApproval} awaiting approval` : "Prepared", ring: actionCount ? 100 : 0, tone: pendingApproval ? "amber" : "teal" },
  ];
  const stroke = { teal: "#2DD4BF", amber: "#F59E0B", green: "#10B981" } as const;
  const text = { teal: "text-electric", amber: "text-amber-300", green: "text-emerald-300" } as const;

  return (
    <section aria-labelledby="oi-flow-title" className="oi-grad-dark text-white rounded-2xl p-3.5 sm:px-5 sm:py-3.5 relative overflow-hidden">
      <div className="absolute inset-0 opacity-30 [background:radial-gradient(circle_at_20%_0%,rgba(45,212,191,0.25),transparent_55%),radial-gradient(circle_at_90%_100%,rgba(6,182,212,0.25),transparent_50%)]" aria-hidden="true" />
      <div className="relative space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="oi-flow-title" className="oi-heading text-xs font-bold inline-flex items-center gap-1.5 text-electric">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {c.graphTitle}
          </h2>
          {traceActive ? (
            <button type="button" onClick={onClearTrace} className="rounded-full bg-white/15 hover:bg-white/25 px-3 min-h-[28px] text-[11px] font-semibold">
              {c.clearFocus}
            </button>
          ) : (
            <p className="text-[11px] text-slate-300">{c.traceHint}</p>
          )}
        </div>

        <ol className="flex items-start justify-between gap-1 sm:gap-2" aria-label="Intelligence pipeline">
          {nodes.map((n, i) => {
            const Icon = n.icon;
            return (
              <li key={n.stage} className="contents">
                <button
                  type="button"
                  onClick={() => onSelect(n.stage)}
                  aria-label={`${n.label}: ${n.value}, ${n.status}. Open`}
                  className="group flex flex-col items-center gap-1 text-center w-[22%] sm:w-auto sm:min-w-[100px] rounded-xl p-1 hover:bg-white/5 transition-colors"
                >
                  <span className="relative h-12 w-12 sm:h-14 sm:w-14">
                    <span className={`oi-ping absolute inset-0 rounded-full border ${n.tone === "amber" ? "border-amber-300/50" : "border-electric/50"}`} aria-hidden="true" />
                    <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
                      <circle cx="18" cy="18" r="16" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
                      <circle
                        cx="18" cy="18" r="16" fill="none" stroke={stroke[n.tone]} strokeWidth="2.4" strokeLinecap="round"
                        pathLength={100} strokeDasharray="100" strokeDashoffset={100 - n.ring}
                        className="oi-sweep" style={{ ["--oi-from" as string]: 100, ["--oi-to" as string]: 100 - n.ring } as React.CSSProperties}
                      />
                    </svg>
                    <span className="absolute inset-0 flex flex-col items-center justify-center">
                      <Icon className={`h-3.5 w-3.5 ${text[n.tone]}`} aria-hidden="true" />
                      <span className="oi-mono text-xs sm:text-sm font-extrabold leading-none mt-0.5">{n.value}</span>
                    </span>
                  </span>
                  <span className="text-[11px] font-bold leading-tight">{n.label}</span>
                  <span className={`text-[10px] font-semibold leading-tight ${text[n.tone]}`}>{n.status}</span>
                </button>
                {i < nodes.length - 1 && (
                  <svg className="flex-1 min-w-3 h-4 mt-6" aria-hidden="true" preserveAspectRatio="none">
                    <line x1="0" y1="8" x2="100%" y2="8" stroke={stroke[nodes[i + 1]?.tone ?? "teal"]} strokeWidth="2" strokeLinecap="round" className="oi-flow" opacity="0.8" />
                  </svg>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- contextual metrics */

const ICONS: Record<MetricIcon, LucideIcon> = {
  water: Waves, people: Users, floor: Building2, power: ZapOff, age: User, state: Activity, bleed: Droplets,
  mobility: Activity, vehicle: Car, injury: AlertTriangle, traffic: Route, hazard: Flame, breath: Wind,
};

export function IncidentContextMetrics({ lang, metrics }: { lang: "en" | "hi"; metrics: Metric[] }) {
  const c = COPY[lang];
  return (
    <section aria-label="Reported incident metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {metrics.map((m) => {
        const Icon = ICONS[m.icon] ?? Zap;
        const known = m.value !== null;
        return (
          <div key={m.id} className="oi-card px-3 py-2.5 flex items-center gap-2.5">
            <span className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${known ? "bg-ice text-teal dark:bg-teal-950/50" : "bg-[var(--lb-bg)] text-[var(--lb-muted)]"}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--lb-muted)] leading-tight truncate">{m.label}</div>
              <div className={`oi-heading text-sm sm:text-base font-extrabold leading-tight truncate ${known ? "" : "text-[var(--lb-muted)] text-xs font-semibold"}`}>
                {known ? m.value : c.notReported}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
