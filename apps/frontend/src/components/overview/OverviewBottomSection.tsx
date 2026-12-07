import type { Priority } from "@lifebridge/shared";
import { Activity, ArrowRight, Eye, Filter, Flame, HeartPulse, MapPin, Search } from "lucide-react";
import type { IncidentRecord, NavSection } from "../../types/incident";
import { PriorityBadge, VerificationBadge } from "../StatusBadges";

export function OverviewBottomSection({
  incidents,
  filteredIncidents,
  defaultLocation,
  tableSearch,
  onTableSearchChange,
  severityFilter,
  onCycleSeverity,
  mapZoom,
  onZoomIn,
  onZoomOut,
  onViewIncident,
  onLoadSampleScenario,
  onNavigate,
}: {
  incidents: IncidentRecord[];
  filteredIncidents: IncidentRecord[];
  defaultLocation: string;
  tableSearch: string;
  onTableSearchChange: (val: string) => void;
  severityFilter: "all" | Priority;
  onCycleSeverity: () => void;
  mapZoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onViewIncident: (id: string) => void;
  onLoadSampleScenario: () => void;
  onNavigate?: (nav: NavSection) => void;
}) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <section className="xl:col-span-8 lb-card p-5 space-y-3 shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold">Recent Incidents</h2>
            <p className="text-[11px] text-[var(--lb-muted)]">
              Monitor reported incidents and their response progress.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[var(--lb-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={tableSearch}
                onChange={(e) => onTableSearchChange(e.target.value)}
                placeholder="Search incidents…"
                aria-label="Search recent incidents"
                className="rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] pl-7 pr-2.5 py-1 text-xs w-40 focus:border-brand outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onCycleSeverity}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] px-2.5 py-1 text-xs font-medium hover:border-brand capitalize"
              title="Cycle severity filter"
            >
              <Filter className="h-3 w-3 text-brand" aria-hidden="true" />
              <span>{severityFilter === "all" ? "All Severities" : severityFilter}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.("history")}
              className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1 ml-1"
            >
              <span>View All</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {filteredIncidents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#BAE6FD] dark:border-[#13354D] bg-[#F8FAFC] dark:bg-[#05131F]/60 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-left">
              <div className="h-10 w-10 rounded-xl bg-[#E0F7FA] dark:bg-[#0D2B3E] text-brand flex items-center justify-center shrink-0">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--lb-text)]">
                  {incidents.length === 0 ? "No incidents tracked yet" : "No matching incidents"}
                </div>
                <p className="text-[11px] text-[var(--lb-muted)] mt-0.5">
                  {incidents.length === 0
                    ? "Describe an emergency above or load a quick scenario to test real-time triage and verification."
                    : "Try clearing the search or severity filter."}
                </p>
              </div>
            </div>
            {incidents.length === 0 && (
              <button
                type="button"
                onClick={onLoadSampleScenario}
                className="shrink-0 rounded-xl border border-[#99F6E4] bg-[#E0F7FA] dark:bg-[#0D2B3E] dark:border-[#1B4965] px-3.5 py-2 text-xs font-semibold text-brand hover:opacity-90 transition-opacity"
              >
                Load Sample Scenario
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--lb-border)] text-[var(--lb-muted)]">
                  <th className="py-2 pr-3 font-semibold">Incident</th>
                  <th className="py-2 pr-3 font-semibold">Category</th>
                  <th className="py-2 pr-3 font-semibold">Severity</th>
                  <th className="py-2 pr-3 font-semibold">Verification</th>
                  <th className="py-2 pr-3 font-semibold">Action Status</th>
                  <th className="py-2 pr-3 font-semibold">Created</th>
                  <th className="py-2 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--lb-border)]">
                {filteredIncidents.slice(0, 5).map((inc) => (
                  <tr
                    key={inc.id}
                    tabIndex={0}
                    onClick={() => onViewIncident(inc.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onViewIncident(inc.id);
                      }
                    }}
                    className="hover:bg-[#E0F7FA]/35 dark:hover:bg-[#0D2B3E]/40 cursor-pointer transition-colors focus:outline-none focus:bg-[#E0F7FA]/45"
                  >
                    <td className="py-2.5 pr-3 max-w-[240px]">
                      <div className="font-semibold text-[var(--lb-text)] truncate">{inc.title}</div>
                      <div className="font-mono text-[10px] text-[var(--lb-muted)]">{inc.id}</div>
                    </td>
                    <td className="py-2.5 pr-3 capitalize whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {inc.category === "medical" ? (
                          <HeartPulse className="h-3.5 w-3.5 text-critical" aria-hidden="true" />
                        ) : inc.category === "fire" ? (
                          <Flame className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                        ) : (
                          <Activity className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                        )}
                        <span>{inc.category.replace("_", " ")}</span>
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <PriorityBadge priority={inc.priority} />
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <VerificationBadge status={inc.verificationSummary} />
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className="inline-block whitespace-nowrap rounded-full bg-[#E0F7FA] dark:bg-[#0D2B3E] px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                        {inc.actionStatusSummary}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--lb-muted)] whitespace-nowrap tabular-nums">
                      {new Date(inc.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewIncident(inc.id);
                        }}
                        aria-label={`View ${inc.id}`}
                        className="p-1.5 rounded-lg hover:bg-teal-50 text-brand"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="xl:col-span-4 lb-card p-5 space-y-3 shadow-subtle">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Incident Map</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate?.("disaster")}
            className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1"
          >
            <span>View Map</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>

        <div className="relative h-52 rounded-2xl border border-[#13354D] bg-[#081C2C] overflow-hidden flex items-center justify-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ transform: `scale(${mapZoom})`, transition: "transform 200ms ease" }}
            className="absolute inset-0 w-full h-full opacity-55"
          >
            <defs>
              <pattern id="ov-grid" width="12" height="12" patternUnits="userSpaceOnUse">
                <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#2DD4BF" strokeOpacity="0.22" strokeWidth="0.3" />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#ov-grid)" />
            <circle cx="50" cy="50" r="22" fill="none" stroke="#2DD4BF" strokeOpacity="0.25" strokeWidth="0.4" strokeDasharray="2,2" />
            <circle cx="50" cy="50" r="38" fill="none" stroke="#2DD4BF" strokeOpacity="0.16" strokeWidth="0.35" />
            <path d="M 8 84 Q 48 48 92 18" fill="none" stroke="#2DD4BF" strokeOpacity="0.35" strokeWidth="0.9" strokeDasharray="2,1.5" />
            <path d="M 16 18 Q 52 54 84 82" fill="none" stroke="#94A3B8" strokeOpacity="0.35" strokeWidth="0.7" />
          </svg>

          {defaultLocation && (
            <div className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-lg border border-[#1B4965] bg-[#05131F]/85 px-2 py-1 text-[10px] font-mono text-[#E0F7FA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
              <span className="truncate max-w-[160px]">{defaultLocation}</span>
            </div>
          )}

          <div className="absolute bottom-2.5 right-2.5 z-10 flex flex-col rounded-lg border border-[#1B4965] bg-[#05131F]/90 text-[#E0F7FA] shadow-subtle overflow-hidden text-xs font-bold">
            <button
              type="button"
              aria-label="Zoom in map"
              onClick={onZoomIn}
              className="px-2.5 py-1 hover:bg-[#0D2B3E] transition-colors"
            >
              +
            </button>
            <button
              type="button"
              aria-label="Zoom out map"
              onClick={onZoomOut}
              className="px-2.5 py-1 border-t border-[#1B4965] hover:bg-[#0D2B3E] transition-colors"
            >
              -
            </button>
          </div>

          {incidents.length === 0 ? (
            <div className="relative z-10 text-center px-4">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#1B4965] bg-[#05131F]/85 px-3 py-2 text-[11px] text-[#CBD5E1]">
                <MapPin className="h-3.5 w-3.5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                <span>Map pins appear when incidents include location data.</span>
              </div>
            </div>
          ) : (
            incidents.slice(0, 4).map((inc, idx) => (
              <button
                key={inc.id}
                type="button"
                aria-label={`Open ${inc.id} at ${inc.location}`}
                onClick={() => onViewIncident(inc.id)}
                style={{ left: `${25 + idx * 18}%`, top: `${35 + (idx % 2) * 28}%` }}
                title={`${inc.id}: ${inc.location}`}
                className={`absolute z-10 h-7 w-7 rounded-full text-white flex items-center justify-center shadow-[0_0_16px_rgba(45,212,191,0.4)] border-2 border-[#E0F7FA] ${
                  inc.priority === "urgent" ? "bg-critical" : "bg-warning"
                }`}
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
