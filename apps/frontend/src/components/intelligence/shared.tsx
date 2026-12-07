import type { ReactNode } from "react";
import { Radio, Stethoscope, type LucideIcon } from "lucide-react";
import type { useLiveContext } from "../../useLiveContext";

export type LiveFeedItem = NonNullable<ReturnType<typeof useLiveContext>["data"]>["items"][number];

export function formatAge(iso?: string | null): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return "time unknown";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

interface IntelligenceHeroProps {
  variant: "live" | "medical";
  eyebrow: string;
  headline: string;
  description: string;
  rightControls?: ReactNode;
}

export function IntelligenceHero({
  variant,
  eyebrow,
  headline,
  description,
  rightControls,
}: IntelligenceHeroProps) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#13354D] bg-gradient-to-br from-[#081C2C] via-[#0C2B3E] to-[#0F3446] px-5 py-5 sm:px-7 sm:py-6 text-white shadow-card">
      {/* Subtle atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#2DD4BF]/12 blur-[80px]"
      />

      {/* Right-side vector artwork */}
      {variant === "live" ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 260 120"
          className="pointer-events-none hidden lg:block absolute right-6 top-1/2 -translate-y-1/2 w-60 h-28 opacity-30"
          fill="none"
        >
          <circle cx="195" cy="60" r="18" stroke="#2DD4BF" strokeWidth="1" />
          <circle cx="195" cy="60" r="34" stroke="#2DD4BF" strokeWidth="0.9" strokeDasharray="3 3" />
          <circle cx="195" cy="60" r="50" stroke="#06B6D4" strokeWidth="0.8" />
          <path d="M10 86 Q 70 40 130 68 T 250 34" stroke="#2DD4BF" strokeWidth="1.2" strokeDasharray="4 3" />
          <path d="M20 105 Q 90 75 160 92 T 250 65" stroke="#E0F7FA" strokeOpacity="0.4" strokeWidth="0.9" />
          <circle cx="195" cy="60" r="3.5" fill="#2DD4BF" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 260 80"
          className="pointer-events-none hidden lg:block absolute right-8 top-1/2 -translate-y-1/2 w-64 h-20 opacity-45"
          fill="none"
        >
          <path
            d="M0 40 H55 L70 40 L80 14 L92 66 L104 26 L114 40 H168 L182 40 L192 10 L204 70 L216 24 L226 40 H260"
            stroke="#2DD4BF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="lb-ecg-animate"
          />
        </svg>
      )}

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#2DD4BF]">
            {eyebrow}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {headline}
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            {description}
          </p>
        </div>
        {rightControls && <div className="relative z-10 shrink-0">{rightControls}</div>}
      </div>
    </section>
  );
}

interface WorkspaceTabsProps {
  active: "live" | "medical";
  onChange: (tab: "live" | "medical") => void;
}

export function WorkspaceTabs({ active, onChange }: WorkspaceTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Intelligence workspace"
      className="flex items-center gap-2 border-b border-[var(--lb-border)] pb-0"
    >
      <button
        type="button"
        role="tab"
        aria-selected={active === "live"}
        onClick={() => onChange("live")}
        className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors rounded-t-xl ${
          active === "live"
            ? "border-[#0D9488] text-brand bg-[#E0F7FA]/45 dark:bg-[#0D2B3E]/50"
            : "border-transparent text-[var(--lb-muted)] hover:text-[var(--lb-text)]"
        }`}
      >
        <Radio className="h-4 w-4" aria-hidden="true" />
        <span>Live Intelligence</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "medical"}
        onClick={() => onChange("medical")}
        className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors rounded-t-xl ${
          active === "medical"
            ? "border-[#0D9488] text-brand bg-[#E0F7FA]/45 dark:bg-[#0D2B3E]/50"
            : "border-transparent text-[var(--lb-muted)] hover:text-[var(--lb-text)]"
        }`}
      >
        <Stethoscope className="h-4 w-4" aria-hidden="true" />
        <span>Medical Intelligence</span>
      </button>
    </div>
  );
}

interface IntelligenceMetricCardProps {
  icon: LucideIcon;
  value: number;
  label: string;
  tone: "teal" | "red" | "amber" | "blue";
  subtext?: string;
}

const METRIC_TONE: Record<IntelligenceMetricCardProps["tone"], string> = {
  teal: "bg-teal-50 text-[#0D9488] dark:bg-teal-950/50 dark:text-[#2DD4BF]",
  red: "bg-red-50 text-critical dark:bg-red-950/50",
  amber: "bg-amber-50 text-warning dark:bg-amber-950/50",
  blue: "bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400",
};

export function IntelligenceMetricCard({
  icon: Icon,
  value,
  label,
  tone,
  subtext,
}: IntelligenceMetricCardProps) {
  return (
    <div className="lb-card px-4 py-3 flex items-center gap-3.5 shadow-subtle">
      <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${METRIC_TONE[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold leading-none tabular-nums text-[var(--lb-text)]">{value}</div>
        <div className="text-xs font-semibold text-[var(--lb-muted)] mt-1 truncate">{label}</div>
        {subtext && <div className="text-[10px] text-[var(--lb-muted)] truncate">{subtext}</div>}
      </div>
    </div>
  );
}
