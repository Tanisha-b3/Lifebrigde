import { AlertTriangle, RefreshCw, XCircle } from "lucide-react";
import type { Priority } from "@lifebridge/shared";
import { T, type Lang } from "../i18n";
import {
  AnalysisPipeline,
  IntelligenceCore,
  LiveTriagePanel,
  type PipelineStageStatus,
} from "./incident-workspace/IntelligenceSidebar";
import { IncidentWorkflowStepper, IncidentWorkspaceHero } from "./incident-workspace/WorkspaceHeader";

interface AnalysisProgressProps {
  lang: Lang;
  activeStage: number;
  immediatePriority?: Priority;
  immediateSteps: string[];
  error: string | null;
  onCancel: () => void;
  onRetry: () => void;
}

export function AnalysisProgress({
  lang,
  activeStage,
  immediatePriority,
  immediateSteps,
  error,
  onCancel,
  onRetry,
}: AnalysisProgressProps) {
  const t = T[lang];

  const stages: PipelineStageStatus[] = Array.from({ length: 6 }, (_, idx) => {
    if (error && idx === activeStage) return "failed";
    if (idx < activeStage) return "completed";
    if (idx === activeStage && !error) return "processing";
    return "waiting";
  });

  return (
    <div className="space-y-5">
      <IncidentWorkspaceHero />
      <IncidentWorkflowStepper currentStep={2} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Analyzing Your Incident</h2>
          <p className="text-xs text-[var(--lb-muted)]">
            {t.stages[Math.min(activeStage, 5)]} — immediate deterministic safety guidance remains visible below.
          </p>
        </div>
        {!error && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3.5 py-2 text-xs font-semibold hover:border-critical min-h-[38px]"
          >
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cancel Analysis</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          <IntelligenceCore
            active={!error}
            hasText={true}
            hasVoice={false}
            hasImage={false}
            hasDoc={false}
            hasLocation={true}
            hasContext={true}
            statusText={error ? "Analysis interrupted" : t.stages[Math.min(activeStage, 5)]}
          />

          <LiveTriagePanel
            hasInput={Boolean(immediatePriority)}
            priority={immediatePriority}
            reasons={[]}
            guidance={immediateSteps}
          />
        </div>

        <div className="lg:col-span-7 space-y-4">
          <AnalysisPipeline stages={stages} />

          {error && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-critical">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Analysis interrupted: {error}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 min-h-[40px]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry Analysis</span>
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-4 py-2 text-xs font-semibold min-h-[40px]"
                >
                  <span>Back to Capture</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
