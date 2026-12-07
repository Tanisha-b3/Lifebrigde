import { useState } from "react";
import { AlertTriangle, Check, Copy, Download, FileText, HeartPulse, Pill, ShieldAlert } from "lucide-react";
import type { IncidentRecord } from "../types/incident";
import { PriorityBadge } from "./StatusBadges";

interface MedicalIntelligenceViewProps {
  incidents: IncidentRecord[];
}

export function MedicalIntelligenceView({ incidents }: MedicalIntelligenceViewProps) {
  const medicalIncidents = incidents.filter((i) => i.category === "medical" || i.category === "road_safety");
  const [selectedId, setSelectedId] = useState(medicalIncidents[0]?.id ?? "");
  const [tab, setTab] = useState<"timeline" | "documents" | "handover">("timeline");
  const [copied, setCopied] = useState(false);

  const inc = medicalIncidents.find((i) => i.id === selectedId) ?? medicalIncidents[0];

  if (!inc) {
    return (
      <div className="lb-card p-8 text-center space-y-2">
        <HeartPulse className="h-7 w-7 text-critical mx-auto" />
        <h2 className="text-sm font-bold">No medical incidents recorded yet</h2>
        <p className="text-xs text-[var(--lb-muted)] max-w-md mx-auto">
          Submit a medical emergency or upload a prescription/lab report from Overview or New Incident to populate this workspace.
        </p>
      </div>
    );
  }

  const handoverText = [
    `LIFEBRIDGE AI — EMERGENCY HANDOVER BRIEF (${inc.id})`,
    `Priority: ${inc.priority.toUpperCase()} | Location: ${inc.location}`,
    `Patient / Affected: ${inc.peopleAffected}`,
    `Summary: ${inc.summary}`,
    `Risk Factors: ${inc.riskFactors.join("; ")}`,
    `Missing Info: ${inc.missingInformation.join("; ") || "None"}`,
    `Note: Non-diagnostic summary generated for clinician review.`,
  ].join("\n");

  function copyHandover() {
    navigator.clipboard?.writeText(handoverText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadHandover() {
    const blob = new Blob([handoverText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${inc?.id ?? "handover"}-handover.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <HeartPulse className="h-5 w-5 text-critical" />
            <span>Medical Intelligence</span>
          </h1>
          <p className="text-xs text-[var(--lb-muted)]">
            Structured patient timeline, medication discrepancy checks, and paramedic handover brief.
          </p>
        </div>

        <select
          aria-label="Select medical incident"
          value={inc.id}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 py-2 text-xs font-semibold"
        >
          {medicalIncidents.map((m) => (
            <option key={m.id} value={m.id}>
              {m.id} — {m.title}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-warning shrink-0" />
        <span>
          LifeBridge AI does not provide autonomous diagnoses or medication prescriptions. Always verify medication dosages with the patient or physical prescription.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Patient Information Card */}
        <div className="lg:col-span-5 lb-card p-5 space-y-4 shadow-subtle">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Patient Information</h2>
            <PriorityBadge priority={inc.priority} />
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="rounded-xl bg-[var(--lb-bg)] p-3 border border-[var(--lb-border)]">
              <dt className="text-[11px] text-[var(--lb-muted)]">Patient / Affected</dt>
              <dd className="font-semibold mt-0.5">{inc.peopleAffected}</dd>
            </div>
            <div className="rounded-xl bg-[var(--lb-bg)] p-3 border border-[var(--lb-border)]">
              <dt className="text-[11px] text-[var(--lb-muted)]">Known Allergies</dt>
              <dd className="font-semibold mt-0.5">Not confirmed — ask patient/family</dd>
            </div>
            <div className="rounded-xl bg-[var(--lb-bg)] p-3 border border-[var(--lb-border)]">
              <dt className="text-[11px] text-[var(--lb-muted)]">Reported Symptoms &amp; Signals</dt>
              <dd className="font-semibold mt-0.5">{inc.riskFactors.join(", ") || "See summary"}</dd>
            </div>
            <div className="rounded-xl bg-[var(--lb-bg)] p-3 border border-[var(--lb-border)]">
              <dt className="text-[11px] text-[var(--lb-muted)] flex items-center gap-1">
                <Pill className="h-3 w-3 text-brand" /> Medications / History
              </dt>
              <dd className="font-semibold mt-0.5">{inc.summary}</dd>
            </div>
          </dl>

          {inc.contradictions.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50/60 dark:bg-red-950/30 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-critical">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Medication / Record Discrepancy</span>
              </div>
              {inc.contradictions.map((c) => (
                <div key={c.id} className="text-xs text-[var(--lb-muted)]">
                  <strong>{c.key}:</strong> {c.claimA.value} vs. {c.claimB.value}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Tabbed Timeline | Documents | Handover */}
        <div className="lg:col-span-7 lb-card p-5 space-y-4 shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lb-border)] pb-3">
            <div className="flex gap-1.5">
              {[
                { id: "timeline" as const, label: "Symptom Timeline" },
                { id: "documents" as const, label: `Documents (${inc.evidence.length})` },
                { id: "handover" as const, label: "Handover Report" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    tab === t.id ? "bg-brand text-white" : "bg-[var(--lb-bg)] text-[var(--lb-muted)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={copyHandover}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] px-2.5 py-1.5 text-xs font-semibold"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-verified" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={downloadHandover}
                className="inline-flex items-center gap-1 rounded-lg bg-brand text-white px-2.5 py-1.5 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {tab === "timeline" && (
            <div className="space-y-3">
              {inc.timeline.map((entry, idx) => (
                <div key={idx} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 text-xs flex gap-3">
                  <span className="font-mono font-bold text-brand shrink-0">{entry.time}</span>
                  <div>
                    <div className="font-semibold">{entry.event}</div>
                    <div className="text-[11px] text-[var(--lb-muted)]">Source: {entry.source}</div>
                  </div>
                </div>
              ))}
              {inc.missingInformation.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs space-y-1">
                  <div className="font-bold text-warning">Missing Critical Information</div>
                  <ul className="list-disc pl-4 text-[var(--lb-muted)]">
                    {inc.missingInformation.map((m) => (
                      <li key={m}>{m.replace(/_/g, " ")}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {tab === "documents" && (
            <div className="space-y-2.5">
              {inc.evidence.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-brand" />
                    <span>{ev.title}</span>
                  </div>
                  <p className="text-[var(--lb-muted)]">{ev.content ?? ev.transcript ?? "Attachment metadata only."}</p>
                </div>
              ))}
            </div>
          )}

          {tab === "handover" && (
            <pre className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3.5 text-xs font-mono whitespace-pre-wrap leading-relaxed">
              {handoverText}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
