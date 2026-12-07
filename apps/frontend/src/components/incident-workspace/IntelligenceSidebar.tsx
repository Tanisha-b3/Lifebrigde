import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  HeartPulse,
  Loader2,
  MapPin,
  Mic,
  PhoneCall,
  Radio,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  Type,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Priority } from "@lifebridge/shared";
import { PriorityBadge } from "../StatusBadges";

export type PipelineStageStatus =
  | "waiting"
  | "processing"
  | "completed"
  | "partial"
  | "failed"
  | "skipped"
  | "fallback";

/* ── Signature Dark Navy Intelligence Core ────────────────────────────────── */
export function IntelligenceCore({
  active,
  hasText,
  hasVoice,
  hasImage,
  hasDoc,
  hasLocation,
  hasContext,
  statusText,
}: {
  active: boolean;
  hasText: boolean;
  hasVoice: boolean;
  hasImage: boolean;
  hasDoc: boolean;
  hasLocation: boolean;
  hasContext: boolean;
  statusText?: string;
}) {
  const nodes: { label: string; icon: LucideIcon; connected: boolean }[] = [
    { label: "Text", icon: Type, connected: hasText },
    { label: "Voice", icon: Mic, connected: hasVoice },
    { label: "Images", icon: Camera, connected: hasImage },
    { label: "Docs", icon: FileText, connected: hasDoc },
    { label: "Location", icon: MapPin, connected: hasLocation },
    { label: "Context", icon: Radio, connected: hasContext },
  ];

  return (
    <section className="rounded-2xl border border-[#13354D] bg-gradient-to-br from-[#081C2C] to-[#0F3446] p-5 text-white shadow-card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-1.5 text-white">
            <Sparkles className="h-4 w-4 text-[#2DD4BF]" aria-hidden="true" />
            <span>AI Intelligence Engine</span>
          </h2>
          <p className="text-[11px] text-[#94A3B8]">Powered by Gemini</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
            active
              ? "border-[#2DD4BF]/50 bg-[#2DD4BF]/15 text-[#2DD4BF]"
              : "border-[#1B4965] bg-[#05131F]/80 text-[#94A3B8]"
          }`}
        >
          {active ? "Analyzing" : "Ready for analysis"}
        </span>
      </div>

      {/* Central SVG Orbital Core */}
      <div className="relative flex flex-col items-center justify-center py-3">
        <div className="relative h-28 w-28 flex items-center justify-center">
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full border border-[#2DD4BF]/25 ${active ? "animate-ping" : ""}`}
          />
          <div aria-hidden="true" className="absolute inset-2 rounded-full border border-[#2DD4BF]/35" />
          <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] text-[#081C2C] flex items-center justify-center shadow-[0_0_28px_rgba(45,212,191,0.4)]">
            <Sparkles className={`h-7 w-7 ${active ? "animate-pulse" : ""}`} aria-hidden="true" />
          </div>
        </div>
        <p className="text-xs font-semibold text-[#E0F7FA] mt-2 text-center">
          {statusText ?? (active ? "Orchestrating multimodal extraction…" : "Waiting for incident submission.")}
        </p>
      </div>

      {/* Connected Evidence Nodes */}
      <div className="grid grid-cols-3 gap-2">
        {nodes.map((node) => {
          const Icon = node.icon;
          return (
            <div
              key={node.label}
              className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 text-[11px] transition-colors ${
                node.connected
                  ? "border-[#2DD4BF]/50 bg-[#2DD4BF]/12 text-[#E0F7FA] font-semibold"
                  : "border-[#13354D] bg-[#05131F]/60 text-[#94A3B8]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${node.connected ? "text-[#2DD4BF]" : ""}`} aria-hidden="true" />
              <span className="truncate">{node.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── Six-Stage Analysis Pipeline ──────────────────────────────────────────── */
const PIPELINE_METADATA = [
  { title: "Understand intent", desc: "Interpret the reported situation.", icon: Sparkles },
  { title: "Extract information", desc: "Convert unstructured input into critical facts.", icon: FileText },
  { title: "Identify risks", desc: "Assess potential urgency and safety concerns.", icon: ShieldAlert },
  { title: "Verify evidence", desc: "Check available supporting sources.", icon: SearchCheck },
  { title: "Resolve conflicts", desc: "Identify contradictory or incomplete information.", icon: AlertTriangle },
  { title: "Generate action plan", desc: "Prepare prioritized, human-reviewed recommendations.", icon: Zap },
] as const;

export function PipelineStage({
  index,
  status,
  durationMs,
}: {
  index: number;
  status: PipelineStageStatus;
  durationMs?: number;
}) {
  const meta = PIPELINE_METADATA[index]!;
  const Icon = meta.icon;

  const badgeCls =
    status === "completed"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : status === "processing"
        ? "bg-[#2DD4BF]/15 text-[#2DD4BF] border-[#2DD4BF]/35"
        : status === "partial" || status === "fallback"
          ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
          : status === "failed"
            ? "bg-red-500/15 text-red-300 border-red-500/30"
            : "bg-white/5 text-[#94A3B8] border-[#13354D]";

  const label =
    status === "completed"
      ? "Completed"
      : status === "processing"
        ? "Processing"
        : status === "partial"
          ? "Partial"
          : status === "failed"
            ? "Failed"
            : status === "fallback"
              ? "Fallback"
              : status === "skipped"
                ? "Skipped"
                : "Waiting";

  return (
    <li className="flex items-start justify-between gap-2.5 py-2 first:pt-0 last:pb-0">
      <div className="flex items-start gap-2.5 min-w-0">
        <div
          className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
            status === "completed"
              ? "bg-emerald-500/20 text-emerald-300"
              : status === "processing"
                ? "bg-[#2DD4BF]/20 text-[#2DD4BF]"
                : status === "failed"
                  ? "bg-red-500/20 text-red-300"
                  : "bg-[#05131F] text-[#94A3B8]"
          }`}
        >
          {status === "processing" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : status === "completed" ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : status === "failed" ? (
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white">
            0{index + 1} — {meta.title}
          </div>
          <div className="text-[11px] text-[#94A3B8]">{meta.desc}</div>
        </div>
      </div>

      <div className="flex flex-col items-end gap-0.5 shrink-0">
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeCls}`}>
          {label}
        </span>
        {durationMs != null && (
          <span className="text-[10px] font-mono text-[#94A3B8]">{durationMs}ms</span>
        )}
      </div>
    </li>
  );
}

export function AnalysisPipeline({ stages }: { stages: PipelineStageStatus[] }) {
  return (
    <section className="rounded-2xl border border-[#13354D] bg-[#081C2C] p-4 text-white space-y-2.5 shadow-subtle">
      <div className="flex items-center justify-between text-xs font-bold text-[#E0F7FA]">
        <span>6-Stage Verification Pipeline</span>
        <Clock className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
      </div>
      <ol className="divide-y divide-[#13354D]" aria-label="Analysis pipeline stages">
        {PIPELINE_METADATA.map((_, idx) => (
          <PipelineStage key={idx} index={idx} status={stages[idx] ?? "waiting"} />
        ))}
      </ol>
    </section>
  );
}

/* ── Live Pre-Submit Safety Triage Panel ──────────────────────────────────── */
export function RiskStatusIndicator({ priority }: { priority: Priority }) {
  return (
    <div className="inline-flex items-center gap-2">
      <PriorityBadge priority={priority} />
      <span className="text-[11px] text-[var(--lb-muted)]">Deterministic on-device</span>
    </div>
  );
}

export function LiveTriagePanel({
  hasInput,
  priority,
  reasons,
  guidance,
}: {
  hasInput: boolean;
  priority?: Priority;
  reasons: string[];
  guidance: string[];
}) {
  return (
    <section
      aria-live="polite"
      className="lb-card p-4 space-y-3 shadow-subtle"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <HeartPulse className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Live Safety Triage</span>
          </h3>
          <p className="text-[11px] text-[var(--lb-muted)]">Immediate on-device risk assessment</p>
        </div>
        <span className="rounded-full bg-[#E0F7FA] dark:bg-[#0D2B3E] px-2.5 py-0.5 text-[10px] font-semibold text-brand">
          On-device
        </span>
      </div>

      {!hasInput || !priority ? (
        <div className="rounded-xl border border-dashed border-[var(--lb-border)] bg-[var(--lb-bg)] p-4 text-center space-y-2">
          <svg aria-hidden="true" viewBox="0 0 180 28" className="w-36 h-6 mx-auto opacity-70" fill="none">
            <path
              d="M0 14 H55 L64 14 L70 5 L77 23 L83 9 L88 14 H180"
              stroke="#0D9488"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="text-xs font-bold text-[var(--lb-text)]">Awaiting input</div>
          <p className="text-[11px] text-[var(--lb-muted)]">
            Start describing the incident to receive immediate safety guidance before submitting to Gemini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <RiskStatusIndicator priority={priority} />

          {priority === "urgent" && (
            <div className="rounded-xl border border-red-200 bg-red-50/90 dark:border-red-900/60 dark:bg-red-950/35 p-3 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-critical">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Urgent safety signals detected — do not wait for AI analysis.</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-1 rounded-lg bg-critical px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-700"
                >
                  <PhoneCall className="h-3 w-3" aria-hidden="true" />
                  <span>Call 112</span>
                </a>
                <a
                  href="tel:108"
                  className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-[11px] font-bold text-critical hover:bg-red-50"
                >
                  <PhoneCall className="h-3 w-3" aria-hidden="true" />
                  <span>Ambulance 108</span>
                </a>
              </div>
            </div>
          )}

          {reasons.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--lb-muted)]">
                Detected signals
              </div>
              <ul className="space-y-1 text-xs">
                {reasons.slice(0, 3).map((r) => (
                  <li key={r} className="flex items-start gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand mt-1.5 shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {guidance.length > 0 && (
            <div className="space-y-1 border-t border-[var(--lb-border)] pt-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--lb-muted)]">
                Immediate guidance
              </div>
              <ul className="space-y-1 text-xs text-[var(--lb-muted)]">
                {guidance.slice(0, 3).map((g) => (
                  <li key={g}>• {g}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[10px] text-[var(--lb-muted)]">
            Non-diagnostic safety guidance only. Unprocessed files are not verified until analyzed.
          </p>
        </div>
      )}
    </section>
  );
}
