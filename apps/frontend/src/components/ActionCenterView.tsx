import { useMemo, useState } from "react";
























import { CheckCircle2, ChevronDown, ChevronUp, Columns, Eye, RefreshCw, ShieldCheck, Table, X, Zap } from "lucide-react";
import type { ActionExecutionStatus, IncidentRecord } from "../types/incident";
import { useDialog } from "./incident/useDialog";

interface ActionCenterViewProps {
  canManage?: boolean;
  incidents: IncidentRecord[];
  onApproveAction: (incidentId: string, actionId: string) => void;
  onExecuteAction?: (incidentId: string, actionId: string) => void;
}

type TabKey = "attention" | "approval" | "progress" | "completed" | "failed";

export function ActionCenterView({ incidents, onApproveAction, onExecuteAction, canManage = false }: ActionCenterViewProps) {
  const [tab, setTab] = useState<TabKey>("attention");
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [drawerActionId, setDrawerActionId] = useState<string | null>(null);

  const allActions = useMemo(
    () =>
      incidents.flatMap((inc) =>
        inc.actions.map((a) => ({
          ...a,
          incidentId: inc.id,
          incidentTitle: inc.title,
        })),
      ),
    [incidents],
  );

  function matchesTab(status: ActionExecutionStatus, t: TabKey) {
    if (t === "attention") return status === "recommended";
    if (t === "approval") return status === "pending_approval";
    if (t === "progress") return status === "approved" || status === "executing" || status === "prepared";
    if (t === "completed") return status === "completed";
    return status === "failed" || status === "unavailable";
  }

  const filtered = allActions.filter((a) => matchesTab(a.status, tab));

  const tabs: { key: TabKey; label: string }[] = [
    { key: "attention", label: "Requires attention" },
    { key: "approval", label: "Awaiting approval" },
    { key: "progress", label: "Prepared / In progress" },
    { key: "completed", label: "Completed" },
    { key: "failed", label: "Failed / Unavailable" },
  ];

  const kanbanCols = [
    {
      title: "Requires Attention",
      dot: "bg-critical",
      borderTop: "border-t-2 border-t-critical",
      items: allActions.filter((a) => a.status === "recommended"),
    },
    {
      title: "Awaiting Approval",
      dot: "bg-warning",
      borderTop: "border-t-2 border-t-warning",
      items: allActions.filter((a) => a.status === "pending_approval"),
    },
    {
      title: "Prepared",
      dot: "bg-brand",
      borderTop: "border-t-2 border-t-brand",
      items: allActions.filter((a) => a.status === "prepared" || a.status === "approved" || a.status === "executing"),
    },
    {
      title: "Completed",
      dot: "bg-verified",
      borderTop: "border-t-2 border-t-verified",
      items: allActions.filter((a) => a.status === "completed"),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Zap className="h-5 w-5 text-brand" />
            <span>Action Center</span>
          </h1>
          <p className="text-xs text-[var(--lb-muted)]">
            {canManage ? "Review and approve emergency actions across user incidents." : "Track your actions. Responders handle approvals and updates."}
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("kanban")}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              viewMode === "kanban" ? "bg-brand text-white" : "text-[var(--lb-muted)]"
            }`}
          >
            <Columns className="h-3.5 w-3.5" />
            <span>Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              viewMode === "table" ? "bg-brand text-white" : "text-[var(--lb-muted)]"
            }`}
          >
            <Table className="h-3.5 w-3.5" />
            <span>Table</span>
          </button>
        </div>
      </div>

      {viewMode === "kanban" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {kanbanCols.map((col) => (
            <div key={col.title} className={`lb-card ${col.borderTop} p-3.5 space-y-3 shadow-subtle`}>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                  <span>{col.title}</span>
                </h2>
                <span className="rounded-full bg-[var(--lb-bg)] border border-[var(--lb-border)] px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                  {col.items.length}
                </span>
              </div>

              {col.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--lb-border)] p-5 text-center text-[11px] text-[var(--lb-muted)]">
                  No actions in queue
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-0.5">
                  {col.items.map((a) => (
                    <div key={a.id} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 space-y-2 hover:border-teal-200 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold text-brand">{a.incidentId}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDrawerActionId(a.id)}
                            aria-label={`Review ${a.title}`}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--lb-border)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--lb-muted)] hover:border-brand hover:text-brand"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Review</span>
                          </button>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              a.priority === 1
                                ? "bg-red-50 text-critical border border-red-200"
                                : "bg-slate-100 text-[var(--lb-muted)] dark:bg-slate-800"
                            }`}
                          >
                            P{a.priority}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs font-bold leading-snug">{a.title}</div>
                      <p className="text-[11px] text-[var(--lb-muted)] line-clamp-2">{a.reason}</p>
                      <div className="text-[10px] text-[var(--lb-muted)] pt-0.5">{a.responsible}</div>
                      {canManage && (a.status === "recommended" || a.status === "pending_approval") && (
                        <button
                          type="button"
                          onClick={() => onApproveAction(a.incidentId, a.id)}
                          className="w-full rounded-lg bg-brand text-white py-1.5 text-[11px] font-semibold hover:bg-teal-700 shadow-subtle"
                        >
                          {a.sensitive ? "Approve & Prepare" : "Prepare Action"}
                        </button>
                      )}
                      {canManage && a.status === "prepared" && onExecuteAction && (
                        <button
                          type="button"
                          onClick={() => onExecuteAction(a.incidentId, a.id)}
                          className="w-full rounded-lg bg-teal text-white py-1.5 text-[11px] font-semibold hover:opacity-90 shadow-subtle"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5 border-b border-[var(--lb-border)] pb-2">
            {tabs.map((t) => {
              const count = allActions.filter((a) => matchesTab(a.status, t.key)).length;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                    tab === t.key
                      ? "bg-brand text-white"
                      : "bg-[var(--lb-card)] border border-[var(--lb-border)] text-[var(--lb-muted)]"
                  }`}
                >
                  {t.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="lb-card p-4 space-y-2">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--lb-muted)]">No actions in this queue.</div>
            ) : (
              filtered.map((a) => {
                const expanded = expandedId === a.id;
                return (
                  <div key={a.id} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold">
                          {a.title} <span className="font-mono text-[var(--lb-muted)]">({a.incidentId})</span>
                        </div>
                        <div className="text-xs text-[var(--lb-muted)]">{a.reason}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {canManage && (a.status === "recommended" || a.status === "pending_approval") && (
                          <button
                            type="button"
                            onClick={() => onApproveAction(a.incidentId, a.id)}
                            className="rounded-lg bg-brand text-white px-3 py-1.5 text-xs font-semibold min-h-[34px]"
                          >
                            Approve &amp; Prepare
                          </button>
                        )}
                        {canManage && a.status === "failed" && (
                          <button
                            type="button"
                            onClick={() => onApproveAction(a.incidentId, a.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] px-3 py-1.5 text-xs font-semibold"
                          >
                            <RefreshCw className="h-3 w-3" /> Retry
                          </button>
                        )}
                        {canManage && a.status === "prepared" && onExecuteAction && (
                          <button
                            type="button"
                            onClick={() => onExecuteAction(a.incidentId, a.id)}
                            className="rounded-lg bg-teal text-white px-3 py-1.5 text-xs font-semibold min-h-[34px] hover:opacity-90"
                          >
                            Mark Completed
                          </button>
                        )}
                        {a.status === "completed" && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-verified">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {a.status}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setDrawerActionId(a.id)}
                          aria-label={`Review ${a.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--lb-muted)] hover:border-brand hover:text-brand"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Review</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : a.id)}
                          aria-label="Toggle audit history"
                          className="p-1 text-[var(--lb-muted)]"
                        >
                          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    {expanded && (
                      <div className="rounded-lg bg-[var(--lb-card)] border border-[var(--lb-border)] p-3 text-xs space-y-1">
                        <div className="font-semibold">Audit History</div>
                        {a.auditTrail.map((entry, i) => (
                          <div key={i} className="text-[var(--lb-muted)]">
                            [{entry.timestamp}] {entry.actor}: {entry.event} — {entry.detail}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
      {drawerActionId && (() => {
        const selected = allActions.find((a) => a.id === drawerActionId);
        return selected ? (
          <ActionReviewDrawer
            canManage={canManage}
            action={selected}
            onClose={() => setDrawerActionId(null)}
            onApprove={() => {
              onApproveAction(selected.incidentId, selected.id);
              setDrawerActionId(null);
            }}
            onExecute={
              onExecuteAction
                ? () => {
                    onExecuteAction(selected.incidentId, selected.id);
                    setDrawerActionId(null);
                  }
                : undefined
            }
          />
        ) : null;
      })()}
    </div>
  );
}

function ActionReviewDrawer({
  canManage,
  action,
  onClose,
  onApprove,
  onExecute,
}: {
  canManage: boolean;
  action: IncidentRecord["actions"][number] & { incidentId: string; incidentTitle: string };
  onClose: () => void;
  onApprove: () => void;
  onExecute?: () => void;
}) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="action-drawer-title"
        className="h-full w-full max-w-md bg-[var(--lb-card)] border-l border-[var(--lb-border)] shadow-card overflow-y-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#081C2C] text-white px-5 py-4 flex items-center justify-between border-b border-[#13354D]">
          <div>
            <div className="font-mono text-[11px] text-[#2DD4BF]">
              {action.incidentId} · P{action.priority}
            </div>
            <h2 id="action-drawer-title" className="text-sm font-bold">{action.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review drawer"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs flex-1">
          <div className="rounded-xl border border-[#BAE6FD] dark:border-[#1B4965] bg-[#E0F7FA]/45 dark:bg-[#0D2B3E]/50 p-3 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[var(--lb-muted)] leading-relaxed">
              <strong>Prepared only:</strong> LifeBridge AI never dispatches emergency responders or places external calls automatically.
            </p>
          </div>

          <div className="space-y-1">
            <div className="font-bold text-[var(--lb-text)]">Rationale</div>
            <p className="text-[var(--lb-muted)]">{action.reason}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5">
              <div className="text-[10px] text-[var(--lb-muted)]">Responsible</div>
              <div className="font-semibold mt-0.5">{action.responsible}</div>
            </div>
            <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5">
              <div className="text-[10px] text-[var(--lb-muted)]">Current Status</div>
              <div className="font-semibold capitalize mt-0.5">{action.status.replace("_", " ")}</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-[var(--lb-text)]">Supporting Evidence</div>
            {action.supportingEvidence.length === 0 ? (
              <p className="text-[var(--lb-muted)]">No evidence items linked.</p>
            ) : (
              <ul className="space-y-1 list-disc pl-4 text-[var(--lb-muted)]">
                {action.supportingEvidence.map((ev, idx) => (
                  <li key={idx}>{ev}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-[var(--lb-text)]">Audit Trail</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {action.auditTrail.map((entry, idx) => (
                <div key={idx} className="rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2 text-[11px] text-[var(--lb-muted)]">
                  <span className="font-mono font-semibold text-[var(--lb-text)]">{entry.event}</span> · {entry.actor} — {entry.detail}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[var(--lb-border)] flex items-center justify-end gap-2 bg-[var(--lb-bg)]">
          <button type="button" onClick={onClose} className="rounded-xl border border-[var(--lb-border)] px-4 py-2 text-xs font-semibold">
            Close
          </button>
          {canManage && (action.status === "recommended" || action.status === "pending_approval") && (
            <button type="button" onClick={onApprove} className="rounded-xl bg-brand text-white px-4 py-2 text-xs font-semibold hover:bg-teal-700">
              {action.sensitive ? "Approve & Prepare" : "Prepare Action"}
            </button>
          )}
          {canManage && action.status === "prepared" && onExecute && (
            <button type="button" onClick={onExecute} className="rounded-xl bg-teal text-white px-4 py-2 text-xs font-semibold hover:opacity-90">
              Mark Completed
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
