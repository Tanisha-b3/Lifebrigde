import { useState } from "react";
import type { IncidentRecord } from "../types/incident";

export function ResponderDashboard({ incidents, onViewIncident, loading, error, onRefresh }: {
  incidents: IncidentRecord[];
  onViewIncident: (id: string) => void;
  loading: boolean;
  error: boolean;
  onRefresh: () => void;
}) {
  const [filter, setFilter] = useState("pending");
  const visible = incidents.filter((incident) => filter === "all" || (filter === "approved" ? incident.reviewStatus === "approved" : incident.reviewStatus !== "approved"));
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Responder workspace</h1>
          <p className="mt-1 text-sm text-[var(--lb-muted)]">Review user incidents, send a response, and approve them.</p>
        </div>
        <button type="button" onClick={onRefresh} className="rounded-xl border border-[var(--lb-border)] px-4 py-2 text-sm">Refresh incidents</button>
      </div>
      <label className="flex items-center gap-3 text-sm font-semibold">Show
        <select value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] p-2">
          <option value="pending">Awaiting review</option><option value="approved">Approved</option><option value="all">All incidents</option>
        </select>
      </label>
      {error && <p role="alert" className="text-critical">Unable to load incidents. Please refresh or sign in again.</p>}
      {loading ? <p role="status">Loading incidents…</p> : visible.length === 0 ? <p className="lb-card p-6 text-sm text-[var(--lb-muted)]">No incidents in this queue.</p> : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((incident) => (
            <button type="button" key={incident.id} onClick={() => onViewIncident(incident.id)} className="lb-card p-5 text-left space-y-3 hover:border-brand">
              <div className="flex justify-between gap-3 text-xs font-semibold"><span className="uppercase text-critical">{incident.priority}</span><span>{incident.reviewStatus === "approved" ? "Approved" : incident.reviewStatus === "responded" ? "Responded · awaiting approval" : "Awaiting response"}</span></div>
              <h2 className="font-bold">{incident.title}</h2>
              <p className="line-clamp-2 text-sm text-[var(--lb-muted)]">{incident.summary}</p>
              <p className="text-xs text-[var(--lb-muted)]">{incident.location} · {new Date(incident.createdAt).toLocaleString()}</p>
              <span className="block text-sm font-semibold text-brand">Open incident →</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
