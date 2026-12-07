import { Activity, AlertTriangle, ArrowRight, Layers, ShieldCheck, Sparkles } from "lucide-react";
import type { NavSection } from "../../types/incident";

export interface OverviewMetrics {
  active: number;
  urgent: number;
  verified: number;
  pending: number;
}

export function OverviewHeroBanner() {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#13354D] bg-[#081C2C] text-white lg:min-h-[212px] flex items-center shadow-card">
      <div aria-hidden="true" className="hidden md:block absolute inset-y-0 right-0 w-[52%]">
        <img src="/hero-responders.jpg" alt="" className="h-full w-full object-cover object-center opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#081C2C] via-[#081C2C]/75 to-[#081C2C]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#081C2C]/80 via-transparent to-[#081C2C]/40" />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-[#0D9488]/25 blur-[90px]"
      />

      <div className="relative z-10 w-full px-5 py-5 lg:px-7 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2DD4BF]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GEMINI-POWERED EMERGENCY INTELLIGENCE</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight leading-tight text-white">
            Intelligence that turns information <span className="text-[#2DD4BF]">into action.</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
            Describe, speak, upload or connect real-world information. LifeBridge AI analyzes, verifies and helps you take the right action — fast.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[11px] font-semibold text-[#E0F7FA]">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
              Multimodal Intelligence
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
              Evidence-Backed Insights
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
              Human-Controlled Actions
            </span>
          </div>
        </div>

        <div className="hidden lg:flex lg:col-span-5 flex-col items-end justify-between gap-3">
          <svg aria-hidden="true" viewBox="0 0 260 36" className="w-56 h-8 opacity-90" fill="none">
            <path
              d="M0 18 H60 L72 18 L80 6 L88 30 L96 12 L104 18 H155 L166 18 L174 5 L182 31 L190 11 L198 18 H260"
              stroke="#2DD4BF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lb-ecg-animate"
            />
          </svg>
          <div className="rounded-xl border border-[#2DD4BF]/35 bg-[#05131F]/85 backdrop-blur-md px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#E0F7FA] shadow-subtle">
            <span className="text-[#94A3B8]">Input</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
            <span className="text-[#2DD4BF]">Intelligence</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
            <span className="text-white">Action</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function OverviewKpiRow({
  metrics,
  onNavigate,
}: {
  metrics: OverviewMetrics;
  onNavigate?: (nav: NavSection) => void;
}) {
  return (
    <section aria-label="Operational metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <button
        type="button"
        onClick={() => onNavigate?.("history")}
        className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
      >
        <div>
          <div className="text-xs font-semibold text-[var(--lb-muted)]">Active Incidents</div>
          <div className="text-2xl font-extrabold tabular-nums mt-1 text-[var(--lb-text)]">{metrics.active}</div>
          <div className="text-[11px] text-[var(--lb-muted)] mt-1">
            {metrics.active === 0 ? "No active cases" : "Tracked in workspace"}
          </div>
        </div>
        <div className="h-9 w-9 rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400 flex items-center justify-center shrink-0">
          <Activity className="h-4 w-4" aria-hidden="true" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate?.("history")}
        className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
      >
        <div>
          <div className="text-xs font-semibold text-[var(--lb-muted)]">Urgent Incidents</div>
          <div className={`text-2xl font-extrabold tabular-nums mt-1 ${metrics.urgent > 0 ? "text-critical" : "text-[var(--lb-text)]"}`}>
            {metrics.urgent}
          </div>
          <div className="text-[11px] text-[var(--lb-muted)] mt-1">
            {metrics.urgent > 0 ? "Immediate triage required" : "No urgent escalations"}
          </div>
        </div>
        <div
          className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
            metrics.urgent > 0
              ? "bg-red-50 text-critical dark:bg-red-950/50"
              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          }`}
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate?.("verification")}
        className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
      >
        <div>
          <div className="text-xs font-semibold text-[var(--lb-muted)]">Verified Reports</div>
          <div className="text-2xl font-extrabold tabular-nums mt-1 text-[var(--lb-text)]">{metrics.verified}</div>
          <div className="text-[11px] text-[var(--lb-muted)] mt-1">
            {metrics.verified > 0 ? "Cross-checked sources" : "Awaiting official match"}
          </div>
        </div>
        <div className="h-9 w-9 rounded-xl bg-emerald-50 text-verified dark:bg-emerald-950/50 flex items-center justify-center shrink-0">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate?.("action-center")}
        className="lb-card lb-card-interactive p-4 text-left flex items-start justify-between gap-3 shadow-subtle"
      >
        <div>
          <div className="text-xs font-semibold text-[var(--lb-muted)]">Pending Actions</div>
          <div className="text-2xl font-extrabold tabular-nums mt-1 text-[var(--lb-text)]">{metrics.pending}</div>
          <div className="text-[11px] text-[var(--lb-muted)] mt-1">
            {metrics.pending > 0 ? "Awaiting human approval" : "All actions reviewed"}
          </div>
        </div>
        <div className="h-9 w-9 rounded-xl bg-amber-50 text-warning dark:bg-amber-950/50 flex items-center justify-center shrink-0">
          <Layers className="h-4 w-4" aria-hidden="true" />
        </div>
      </button>
    </section>
  );
}
