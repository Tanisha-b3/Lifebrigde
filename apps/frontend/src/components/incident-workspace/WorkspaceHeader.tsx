import { Check, FilePlus2, SearchCheck, ShieldCheck, Sparkles, Zap } from "lucide-react";

export function IncidentWorkspaceHero() {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#13354D] bg-gradient-to-br from-[#081C2C] to-[#0F3446] px-5 py-4 sm:px-7 sm:py-5 text-white shadow-card min-h-[124px] flex items-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#2DD4BF]/12 blur-[70px]"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 280 70"
        className="pointer-events-none hidden lg:block absolute right-6 top-1/2 -translate-y-1/2 w-64 h-16 opacity-45"
        fill="none"
      >
        <path
          d="M0 35 H65 L80 35 L90 12 L102 58 L114 22 L124 35 H185 L200 35 L210 10 L222 60 L234 20 L244 35 H280"
          stroke="#2DD4BF"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="lb-ecg-animate"
        />
        <circle cx="90" cy="12" r="2.5" fill="#2DD4BF" />
        <circle cx="210" cy="10" r="2.5" fill="#06B6D4" />
      </svg>

      <div className="relative z-10 space-y-1 max-w-2xl">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#2DD4BF]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>AI-POWERED INCIDENT WORKSPACE</span>
          <span className="text-[#94A3B8] font-medium normal-case">· Report a New Incident</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
          Every report can make a difference.
        </h1>
        <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          Share what&apos;s happening. LifeBridge AI transforms real-world information into structured intelligence and safe action plans.
        </p>
      </div>
    </section>
  );
}

const STEPS = [
  { id: 1, title: "Capture", subtitle: "Provide incident details", icon: FilePlus2 },
  { id: 2, title: "Analyze", subtitle: "AI-powered understanding", icon: Sparkles },
  { id: 3, title: "Verify", subtitle: "Check supporting evidence", icon: SearchCheck },
  { id: 4, title: "Act", subtitle: "Review safe recommendations", icon: Zap },
] as const;

export function IncidentWorkflowStepper({ currentStep }: { currentStep: 1 | 2 | 3 | 4 }) {
  return (
    <nav aria-label="Incident workflow progress" className="lb-card px-4 py-3 shadow-subtle overflow-x-auto">
      <ol className="flex items-center justify-between gap-2 min-w-[520px]">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const completed = step.id < currentStep;
          const active = step.id === currentStep;
          return (
            <li key={step.id} className="flex-1 flex items-center gap-2.5">
              <div
                aria-current={active ? "step" : undefined}
                className="flex items-center gap-2.5 min-w-0"
              >
                <div
                  className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                    completed
                      ? "bg-verified border-verified text-white"
                      : active
                        ? "bg-brand border-brand text-white shadow-[0_0_16px_rgba(13,148,136,0.28)]"
                        : "bg-[var(--lb-bg)] border-[var(--lb-border)] text-[var(--lb-muted)]"
                  }`}
                >
                  {completed ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span className="font-mono text-[10px] text-[var(--lb-muted)]">0{step.id}</span>
                    <span className={active ? "text-brand" : completed ? "text-verified" : "text-[var(--lb-muted)]"}>
                      {step.title}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--lb-muted)] truncate">{step.subtitle}</div>
                </div>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`flex-1 h-0.5 rounded-full mx-1 ${
                    completed ? "bg-verified" : "bg-[var(--lb-border)]"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
      <span className="sr-only">
        <ShieldCheck className="h-3 w-3" /> Current step {currentStep} of 4
      </span>
    </nav>
  );
}
