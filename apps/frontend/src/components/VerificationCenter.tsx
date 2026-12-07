import { useState } from "react";
import { AlertCircle, CheckCircle2, Info, ShieldCheck } from "lucide-react";
import type { IncidentRecord } from "../types/incident";
import { VerificationBadge } from "./StatusBadges";

interface VerificationCenterProps {
  incidents: IncidentRecord[];
  selectedIncidentId: string;
  onSelectIncident: (id: string) => void;
  onResolveContradiction: (incidentId: string, contradictionId: string, note: string) => void;
}

export function VerificationCenter({
  incidents,
  selectedIncidentId,
  onSelectIncident,
  onResolveContradiction,
}: VerificationCenterProps) {
  const incident = incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0];
  const [tab, setTab] = useState<"claims" | "contradictions" | "review">("claims");
  const [selectedFactId, setSelectedFactId] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  if (!incident) {
    return (
      <div className="lb-card p-6 text-sm text-[var(--lb-muted)]">
        No incidents available for verification. Submit an incident first to inspect its evidence trail.
      </div>
    );
  }

  const reviewFacts = incident.facts.filter((f) => f.requires_review);
  const shownFacts = tab === "review" ? reviewFacts : incident.facts;
  const inspectedFact = incident.facts.find((f) => f.id === selectedFactId) ?? shownFacts[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-brand" />
            <span>Verification Center</span>
          </h1>
          <p className="text-xs text-[var(--lb-muted)]">
            Verify extracted claims, review supporting evidence, and resolve contradictions.
          </p>
        </div>

        <select
          aria-label="Select incident to verify"
          value={incident.id}
          onChange={(e) => {
            onSelectIncident(e.target.value);
            setSelectedFactId(null);
          }}
          className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 py-2 text-xs font-semibold"
        >
          {incidents.map((inc) => (
            <option key={inc.id} value={inc.id}>
              {inc.id} — {inc.title}
            </option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("claims")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            tab === "claims" ? "bg-brand text-white" : "bg-[var(--lb-card)] border border-[var(--lb-border)] text-[var(--lb-muted)]"
          }`}
        >
          Claims ({incident.facts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("contradictions")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            tab === "contradictions" ? "bg-brand text-white" : "bg-[var(--lb-card)] border border-[var(--lb-border)] text-[var(--lb-muted)]"
          }`}
        >
          Contradictions ({incident.contradictions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("review")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            tab === "review" ? "bg-brand text-white" : "bg-[var(--lb-card)] border border-[var(--lb-border)] text-[var(--lb-muted)]"
          }`}
        >
          Needs Review ({reviewFacts.length})
        </button>
      </div>

      {tab === "contradictions" ? (
        <section className="lb-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-critical" />
              <span>Contradictory Evidence Comparison</span>
            </h2>
            <span className="text-xs text-[var(--lb-muted)]">{incident.contradictions.length} conflict(s)</span>
          </div>

          {incident.contradictions.length === 0 ? (
            <p className="text-xs text-[var(--lb-muted)]">No conflicting claims detected across sources for this incident.</p>
          ) : (
            <div className="space-y-4">
              {incident.contradictions.map((con) => (
                <div key={con.id} className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/30 dark:bg-red-950/20 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-critical">Conflict: {con.key}</span>
                    <span className="text-xs font-semibold">
                      {con.resolutionStatus === "resolved_by_user" ? (
                        <span className="text-verified flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Resolved: {con.resolvedNote}
                        </span>
                      ) : (
                        "Unresolved — Needs human review"
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] p-3.5 space-y-1">
                      <div className="text-[11px] font-semibold text-brand">Source A: {con.claimA.source}</div>
                      <div className="text-sm font-bold">{con.claimA.value}</div>
                    </div>
                    <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] p-3.5 space-y-1">
                      <div className="text-[11px] font-semibold text-teal">Source B: {con.claimB.source}</div>
                      <div className="text-sm font-bold">{con.claimB.value}</div>
                    </div>
                  </div>

                  {con.resolutionStatus !== "resolved_by_user" && (
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={resolutionNotes[con.id] ?? ""}
                        onChange={(e) => setResolutionNotes((p) => ({ ...p, [con.id]: e.target.value }))}
                        placeholder="Confirm which value is accurate…"
                        className="flex-1 min-w-[220px] rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onResolveContradiction(
                            incident.id,
                            con.id,
                            resolutionNotes[con.id] || `Confirmed: ${con.claimB.value}`,
                          )
                        }
                        className="rounded-xl bg-brand text-white px-4 py-1.5 text-xs font-semibold min-h-[36px]"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Claims Table */}
          <section className="lg:col-span-8 lb-card p-4 sm:p-5 space-y-3 shadow-subtle">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--lb-border)] text-[var(--lb-muted)]">
                    <th className="py-2 pr-3 font-semibold">Claim</th>
                    <th className="py-2 pr-3 font-semibold">Source</th>
                    <th className="py-2 pr-3 font-semibold">Freshness</th>
                    <th className="py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--lb-border)]">
                  {shownFacts.map((f) => (
                    <tr
                      key={f.id}
                      onClick={() => setSelectedFactId(f.id)}
                      className={`cursor-pointer transition-colors ${
                        inspectedFact?.id === f.id
                          ? "bg-teal-50/70 dark:bg-teal-950/30"
                          : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <td className="py-3 pr-3 font-medium max-w-xs">{f.fact}</td>
                      <td className="py-3 pr-3 text-[var(--lb-muted)] whitespace-nowrap">{f.source}</td>
                      <td className="py-3 pr-3 text-[var(--lb-muted)] whitespace-nowrap">{f.freshness}</td>
                      <td className="py-3 whitespace-nowrap">
                        <VerificationBadge status={f.detailedStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Right Claim Details Inspector */}
          <aside className="lg:col-span-4 lb-card p-4 sm:p-5 space-y-3 shadow-subtle">
            <h2 className="text-sm font-bold">Claim Details</h2>
            {inspectedFact ? (
              <div className="space-y-3 text-xs">
                <div className="font-semibold text-sm leading-snug">{inspectedFact.fact}</div>
                <VerificationBadge status={inspectedFact.detailedStatus} />
                <div className="rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-3 space-y-1.5">
                  <div>
                    <span className="text-[var(--lb-muted)]">Source: </span>
                    <span className="font-semibold">{inspectedFact.source}</span>
                  </div>
                  <div>
                    <span className="text-[var(--lb-muted)]">Authority: </span>
                    <span className="font-semibold">{inspectedFact.authority}</span>
                  </div>
                  <div>
                    <span className="text-[var(--lb-muted)]">Independently Verified: </span>
                    <span className="font-semibold">
                      {inspectedFact.independently_verified ? "Yes (Official source)" : "No — human review needed"}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-3 text-[11px] text-[var(--lb-muted)] flex items-start gap-2">
                  <Info className="h-3.5 w-3.5 text-brand shrink-0 mt-0.5" />
                  <span>AI confidence is never treated as factual verification.</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--lb-muted)]">Select a claim to inspect its source trail.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
