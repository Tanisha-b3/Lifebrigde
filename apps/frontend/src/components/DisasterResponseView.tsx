import { useMemo, useState } from "react";
import { AlertTriangle, Flame, List, Map as MapIcon, MapPin, ShieldAlert, WifiOff, X } from "lucide-react";
import { useLiveContext } from "../useLiveContext";
import type { IncidentRecord } from "../types/incident";
import { DataStatusPill, PriorityBadge } from "./StatusBadges";

interface DisasterResponseViewProps {
  mode: "disaster" | "road_safety";
  incidents: IncidentRecord[];
  defaultLocation: string;
  onOpenIncident: (incidentId: string) => void;
}

export function DisasterResponseView({
  mode,
  incidents,
  defaultLocation,
  onOpenIncident,
}: DisasterResponseViewProps) {
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [severityFilter, setSeverityFilter] = useState<"all" | "urgent" | "high">("all");
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(incidents[0]?.id ?? null);

  const filtered = useMemo(
    () =>
      incidents.filter((inc) => {
        if (mode === "road_safety" && inc.category !== "road_safety") return false;
        if (severityFilter !== "all" && inc.priority !== severityFilter) return false;
        return true;
      }),
    [incidents, mode, severityFilter],
  );

  const contextPlace = defaultLocation || filtered[0]?.location || incidents[0]?.location || undefined;
  const contextQuery = useLiveContext(contextPlace);
  const weatherItem = contextQuery.data?.items?.find((c) => c.type === "weather");
  const alertItem = contextQuery.data?.items?.find((c) => c.type === "alert");

  const selectedIncident = filtered.find((i) => i.id === selectedIncidentId) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Flame className="h-5 w-5 text-warning" />
            <span>{mode === "road_safety" ? "Road Safety & Traffic Intelligence" : "Disaster Response Intelligence"}</span>
          </h1>
          <p className="text-xs text-[var(--lb-muted)]">
            Live incident overview from your submitted reports and backend context feeds.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as "all" | "urgent" | "high")}
            className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 py-2 text-xs font-medium"
          >
            <option value="all">All severities</option>
            <option value="urgent">Urgent only</option>
            <option value="high">High only</option>
          </select>

          <div className="inline-flex rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === "map" ? "bg-brand text-white" : "text-[var(--lb-muted)]"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === "list" ? "bg-brand text-white" : "text-[var(--lb-muted)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Honest Integration Guardrail */}
      <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] p-3 text-xs flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[var(--lb-muted)]">
          <WifiOff className="h-4 w-4 text-warning shrink-0" />
          <span>
            Live shelter occupancy, safe evacuation routing, and SDRF unit GPS are not connected. Always confirm routes with local authorities (112 / 1070).
          </span>
        </div>
        <DataStatusPill status={filtered.length > 0 ? "live" : "unavailable"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 lb-card p-4 shadow-subtle">
          {viewMode === "map" ? (
            <div className="relative h-[380px] rounded-xl border border-[var(--lb-border)] bg-emerald-50/30 dark:bg-slate-900 overflow-hidden flex items-center justify-center">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-45">
                <defs>
                  <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" strokeWidth="0.2" className="text-slate-400" />
                  </pattern>
                </defs>
                <rect width="100" height="100" fill="url(#grid)" />
                <path d="M 10 80 Q 45 50 90 25" fill="none" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="2,1" />
                <path d="M 20 15 Q 50 45 85 75" fill="none" stroke="#CBD5E1" strokeWidth="1" />
              </svg>

              <div className="absolute top-3 left-3 rounded-lg bg-[var(--lb-card)]/90 border border-[var(--lb-border)] px-2.5 py-1 text-[11px] font-semibold">
                {contextPlace ? `Area: ${contextPlace}` : "Active Incident Map"}
              </div>

              {filtered.length === 0 ? (
                <div className="relative z-10 text-center px-6 text-xs text-[var(--lb-muted)]">
                  No active incidents match this filter yet. Submit an incident to see it plotted here.
                </div>
              ) : (
                filtered.map((inc, idx) => {
                  const x = 22 + ((idx * 19) % 58);
                  const y = 28 + ((idx * 23) % 48);
                  return (
                    <button
                      key={inc.id}
                      type="button"
                      onClick={() => setSelectedIncidentId(inc.id)}
                      style={{ left: `${x}%`, top: `${y}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold shadow-card border-2 transition-transform ${
                        selectedIncidentId === inc.id ? "scale-110 ring-2 ring-brand" : ""
                      } ${
                        inc.priority === "urgent"
                          ? "bg-critical text-white border-white"
                          : inc.priority === "high"
                            ? "bg-warning text-white border-white"
                            : "bg-brand text-white border-white"
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span className="capitalize">{inc.category.replace("_", " ")}</span>
                    </button>
                  );
                })
              )}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--lb-muted)]">
              No active incidents match this filter yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => setSelectedIncidentId(inc.id)}
                  className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-brand"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{inc.title}</div>
                    <div className="text-xs text-[var(--lb-muted)] truncate">
                      {inc.id} · {inc.location}
                    </div>
                  </div>
                  <PriorityBadge priority={inc.priority} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Detail Drawer / Live Hazards & Shelters */}
        <aside className="lg:col-span-4 space-y-4">
          {selectedIncident ? (
            <div className="lb-card p-4 space-y-3 shadow-subtle">
              <div className="flex items-center justify-between">
                <PriorityBadge priority={selectedIncident.priority} />
                <button type="button" onClick={() => setSelectedIncidentId(null)} aria-label="Close drawer">
                  <X className="h-4 w-4 text-[var(--lb-muted)]" />
                </button>
              </div>
              <div className="font-mono text-xs font-bold text-brand">{selectedIncident.id}</div>
              <h2 className="text-sm font-bold">{selectedIncident.title}</h2>
              <div className="text-xs text-[var(--lb-muted)] space-y-1">
                <div>Location: {selectedIncident.location}</div>
                <div>Verification: {selectedIncident.verificationSummary}</div>
                <p className="pt-1 line-clamp-3">{selectedIncident.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenIncident(selectedIncident.id)}
                className="w-full rounded-xl bg-brand text-white py-2 text-xs font-semibold min-h-[38px]"
              >
                Open Incident Intelligence
              </button>
            </div>
          ) : (
            <div className="lb-card p-4 text-xs text-[var(--lb-muted)]">
              Select a map marker or list item to inspect evidence and recommended actions.
            </div>
          )}

          <div className="lb-card p-4 space-y-2.5 shadow-subtle">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--lb-muted)]">Live Hazards &amp; Shelters</h3>
            <div className="rounded-xl bg-[var(--lb-bg)] p-3 text-xs space-y-1 border border-[var(--lb-border)]">
              <div className="font-semibold flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-warning" /> {weatherItem?.title ?? "Weather Feed"}
                </span>
                <DataStatusPill status={weatherItem?.status ?? "unavailable"} />
              </div>
              <p className="text-[var(--lb-muted)]">
                {weatherItem?.detail ?? "Loading live weather context…"}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--lb-bg)] p-3 text-xs space-y-1 border border-[var(--lb-border)]">
              <div className="font-semibold flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-[var(--lb-muted)]" /> {alertItem?.title ?? "Available Shelters"}
                </span>
                <DataStatusPill status={alertItem?.status ?? "unavailable"} />
              </div>
              <p className="text-[var(--lb-muted)]">
                {alertItem?.detail ?? "Live shelter capacity feed unavailable. Contact 1070 / 112 for verified relief camps."}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
