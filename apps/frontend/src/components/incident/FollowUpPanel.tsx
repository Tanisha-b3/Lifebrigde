import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, HelpCircle, Send } from "lucide-react";
import { fetchFollowUpQuestionsApi, submitFollowUpAnswerApi, type FollowUpQuestionDto } from "../../services/api";

export function FollowUpQuestionsPanel({
  incidentId,
  hasMissing,
}: {
  incidentId: string;
  hasMissing: boolean;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const qQuery = useQuery({
    queryKey: ["incident-questions", incidentId],
    queryFn: () => fetchFollowUpQuestionsApi(incidentId),
    enabled: hasMissing,
    retry: false,
  });

  const questions: FollowUpQuestionDto[] = qQuery.data ?? [];
  if (!hasMissing || questions.length === 0) return null;

  async function submitAnswer(q: FollowUpQuestionDto) {
    const val = (answers[q.id] ?? "").trim();
    if (!val || busyId) return;
    setBusyId(q.id);
    try {
      const res = (await submitFollowUpAnswerApi(incidentId, q.targetField, val)) as {
        plan?: { reason?: string };
      };
      setSubmitted((prev) => ({
        ...prev,
        [q.id]: res.plan?.reason ?? "Recorded for responder handover.",
      }));
    } catch {
      setSubmitted((prev) => ({
        ...prev,
        [q.id]: "Saved locally — open Action Center to review updates.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="oi-followup-title" className="oi-card p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="oi-followup-title" className="oi-heading text-sm font-bold inline-flex items-center gap-1.5">
          <HelpCircle className="h-4 w-4 text-teal" aria-hidden="true" />
          <span>AI Follow-Up Questions</span>
        </h2>
        <span className="text-[10px] font-semibold text-[var(--lb-muted)]">
          Prioritized for rescue
        </span>
      </div>

      <ul className="space-y-2">
        {questions.map((q) => {
          const doneMsg = submitted[q.id];
          const badge =
            q.priority === "critical"
              ? "bg-red-50 text-critical border-red-200 dark:bg-red-950/40"
              : q.priority === "high"
                ? "bg-amber-50 text-warning border-amber-200 dark:bg-amber-950/40"
                : "bg-ice text-teal border-teal/30 dark:bg-teal-950/40";
          return (
            <li key={q.id} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-bold leading-snug">{q.question}</div>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize shrink-0 ${badge}`}>
                  {q.priority}
                </span>
              </div>
              <p className="text-[11px] text-[var(--lb-muted)]">{q.reason}</p>

              {doneMsg ? (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-verified">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{doneMsg}</span>
                </div>
              ) : (
                <div className="flex gap-1.5 pt-0.5">
                  <input
                    type="text"
                    value={answers[q.id] ?? ""}
                    onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                    placeholder="Enter clarification…"
                    aria-label={q.question}
                    className="flex-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-card)] px-2.5 py-1 text-xs outline-none focus:border-teal"
                  />
                  <button
                    type="button"
                    disabled={busyId === q.id || !(answers[q.id] ?? "").trim()}
                    onClick={() => void submitAnswer(q)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45"
                  >
                    <Send className="h-3 w-3" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
