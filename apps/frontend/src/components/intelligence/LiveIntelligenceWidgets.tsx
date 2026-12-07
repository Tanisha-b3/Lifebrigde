import { useMemo, useState } from "react";
import {
  ChevronRight,
  CloudRain,
  Compass,
  Eye,
  List,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Wind,
  type LucideIcon,
} from "lucide-react";
import type { IncidentRecord } from "../../types/incident";
import { DataStatusPill, PriorityBadge } from "../StatusBadges";
import { formatAge, type LiveFeedItem } from "./shared";

export {
  IntelligenceFeed,
  NewsFeedItem,
  SituationSummary,
  SourceTransparencyDrawer,
} from "./LiveIntelligenceFeedAndSummary";

/* ── Weather Intelligence Card ────────────────────────────────────────────── */
export function WeatherIntelligenceCard({
  item,
  loading,
}: {
  item?: LiveFeedItem;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-[#13354D] bg-[#081C2C] p-5 text-white animate-pulse space-y-4">
        <div className="h-4 w-32 rounded bg-white/15" />
        <div className="h-10 w-24 rounded bg-white/15" />
        <div className="h-8 w-full rounded bg-white/10" />
      </div>
    );
  }

  if (!item || item.status === "unavailable") {
    return (
      <div className="rounded-2xl border border-[#13354D] bg-gradient-to-br from-[#081C2C] to-[#0F3446] p-5 text-white space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2DD4BF]">Weather Intelligence</span>
          <DataStatusPill status="unavailable" />
        </div>
        <p className="text-xs text-[#CBD5E1]">
          {item?.detail ?? "Weather provider did not return current model data."}
        </p>
      </div>
    );
  }

  const parts = item.detail.split(" · ");
  const temp = parts[0] ?? "—";
  const sky = parts[1] ?? "Conditions reported";
  const extraMetrics = parts.slice(2);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#13354D] bg-gradient-to-br from-[#081C2C] via-[#0C2B3E] to-[#0F4C5C] p-5 text-white shadow-card space-y-4">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#2DD4BF]/15 blur-2xl" />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2DD4BF]">
              Weather Intelligence
            </span>
            <span className="rounded-full border border-[#2DD4BF]/35 bg-[#2DD4BF]/15 px-2 py-0.5 text-[10px] font-semibold text-[#E0F7FA]">
              Model data
            </span>
          </div>
          <div className="mt-2 text-4xl font-extrabold leading-none tabular-nums">{temp}</div>
          <div className="mt-1 text-sm font-medium text-[#E0F7FA]">{sky}</div>
        </div>
        <CloudRain className="h-14 w-14 text-[#2DD4BF]/70 shrink-0" aria-hidden="true" />
      </div>

      {extraMetrics.length > 0 && (
        <div className="relative z-10 grid grid-cols-2 gap-2">
          {extraMetrics.map((metric) => {
            const isVis = /vis/i.test(metric);
            return (
              <div
                key={metric}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 flex items-center gap-2 text-xs text-[#E0F7FA]"
              >
                {isVis ? (
                  <Eye className="h-3.5 w-3.5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                ) : (
                  <Wind className="h-3.5 w-3.5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{metric}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-[#94A3B8]">
        <span>Source: {item.source}</span>
        <span>Updated {formatAge(item.observedAt ?? item.updatedAt)}</span>
      </div>
    </div>
  );
}

/* ── Context Provider Status Card ─────────────────────────────────────────── */
export function ProviderStatusCard({
  icon: Icon,
  name,
  statusLabel,
  statusTone,
  freshness,
  summary,
  source,
  loading,
}: {
  icon: LucideIcon;
  name: string;
  statusLabel: "Live" | "Cached" | "Unavailable" | "No data" | "Unverified" | "Loading";
  statusTone: "live" | "cached" | "unavailable" | "unverified";
  freshness: string;
  summary: string;
  source: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="lb-card p-3.5 animate-pulse space-y-2">
        <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-700" />
      </div>
    );
  }

  const badgeCls =
    statusTone === "live"
      ? "bg-emerald-50 text-verified border-emerald-200 dark:bg-emerald-950/40"
      : statusTone === "cached"
        ? "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300"
        : statusTone === "unverified"
          ? "bg-amber-50 text-warning border-amber-200 dark:bg-amber-950/40"
          : "bg-slate-100 text-[var(--lb-muted)] border-[var(--lb-border)] dark:bg-slate-800";

  return (
    <div className="lb-card p-3.5 space-y-1.5 shadow-subtle">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-7 w-7 rounded-lg bg-[#E0F7FA] dark:bg-[#0D2B3E] text-brand flex items-center justify-center shrink-0">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <span className="text-xs font-bold truncate">{name}</span>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${badgeCls}`}>
          {statusLabel}
        </span>
      </div>
      <p className="text-xs text-[var(--lb-muted)] leading-snug line-clamp-2">{summary}</p>
      <div className="flex items-center justify-between text-[10px] text-[var(--lb-muted)] pt-0.5">
        <span className="truncate">{source}</span>
        <span className="shrink-0">{freshness}</span>
      </div>
    </div>
  );
}

/* ── Situation Map & Unavailable Fallback ─────────────────────────────────── */
export function MapUnavailableState({
  incidents,
  selectedIncident,
  onSelectIncident,
  onOpenIncident,
}: {
  incidents: IncidentRecord[];
  selectedIncident?: IncidentRecord;
  onSelectIncident: (id: string) => void;
  onOpenIncident: (id: string) => void;
}) {
  return (
    <div className="rounded-xl border border-[#1B4965] bg-[#05131F]/80 p-4 space-y-3 text-white">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#0D2B3E] border border-[#1B4965] text-[#2DD4BF] flex items-center justify-center shrink-0">
            <MapIcon className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#E0F7FA]">Map provider not connected</div>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">
              Interactive Google Maps Platform rendering requires an API key. Showing verified reported locations below without fabricated coordinates.
            </p>
          </div>
        </div>
      </div>

      {incidents.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#1B4965] p-3 text-xs text-[#94A3B8]">
          No incident locations reported yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {incidents.slice(0, 4).map((inc) => {
            const active = selectedIncident?.id === inc.id;
            return (
              <div
                key={inc.id}
                onClick={() => onSelectIncident(inc.id)}
                className={`rounded-xl border p-3 cursor-pointer transition-colors space-y-1.5 ${
                  active
                    ? "border-[#2DD4BF] bg-[#0D2B3E]/90"
                    : "border-[#13354D] bg-[#081C2C]/90 hover:border-[#2DD4BF]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#2DD4BF] font-bold">{inc.id}</span>
                  <PriorityBadge priority={inc.priority} />
                </div>
                <div className="text-xs font-semibold text-white flex items-start gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#2DD4BF] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="line-clamp-2">{inc.location}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenIncident(inc.id);
                  }}
                  className="text-[11px] font-semibold text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
                >
                  <span>View incident details</span>
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SituationMap({
  incidents,
  selectedCity,
  coords,
  onOpenIncident,
}: {
  incidents: IncidentRecord[];
  selectedCity: string;
  coords?: { lat: number; lon: number };
  onOpenIncident: (id: string) => void;
}) {
  const locatedIncidents = useMemo(
    () => incidents.filter((i) => i.location && i.location !== "Not specified"),
    [incidents],
  );
  const [selectedId, setSelectedId] = useState<string>(locatedIncidents[0]?.id ?? "");
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);

  const selected = locatedIncidents.find((i) => i.id === selectedId) ?? locatedIncidents[0];

  return (
    <section className="lb-card p-4 space-y-3 shadow-subtle">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Situation Map &amp; Affected Locations</span>
          </h2>
          <p className="text-[11px] text-[var(--lb-muted)]">
            {selectedCity} · {locatedIncidents.length} reported {locatedIncidents.length === 1 ? "location" : "locations"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
                viewMode === "map" ? "bg-[var(--lb-card)] text-brand shadow-subtle" : "text-[var(--lb-muted)]"
              }`}
            >
              <MapIcon className="h-3 w-3" />
              <span>Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
                viewMode === "list" ? "bg-[var(--lb-card)] text-brand shadow-subtle" : "text-[var(--lb-muted)]"
              }`}
            >
              <List className="h-3 w-3" />
              <span>List</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Recenter map"
            title="Recenter"
            className="p-1.5 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] hover:border-brand text-[var(--lb-muted)]"
          >
            <Compass className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Collapse map" : "Expand map"}
            title={expanded ? "Collapse map" : "Expand map"}
            className="p-1.5 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] hover:border-brand text-[var(--lb-muted)]"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {viewMode === "list" ? (
        <ul className="divide-y divide-[var(--lb-border)] text-xs">
          {locatedIncidents.length === 0 ? (
            <li className="py-4 text-[var(--lb-muted)]">No incident locations reported yet.</li>
          ) : (
            locatedIncidents.map((inc) => (
              <li key={inc.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{inc.location}</div>
                  <div className="font-mono text-[10px] text-[var(--lb-muted)]">{inc.id} · {inc.title}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <PriorityBadge priority={inc.priority} />
                  <button
                    type="button"
                    onClick={() => onOpenIncident(inc.id)}
                    className="text-brand font-semibold hover:underline"
                  >
                    View
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      ) : (
        <div
          className={`relative rounded-2xl border border-[#13354D] bg-[#081C2C] overflow-hidden p-4 flex flex-col justify-between gap-3 ${
            expanded ? "min-h-[340px]" : "min-h-[250px]"
          }`}
        >
          {/* Tactical grid background */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ transform: `scale(${zoom})`, transition: "transform 200ms ease" }}
            className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
          >
            <defs>
              <pattern id="live-map-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#2DD4BF" strokeOpacity="0.25" strokeWidth="0.3" />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#live-map-grid)" />
          </svg>

          {/* Top Bar: Legend + Authorized GPS + Zoom */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#E0F7FA]">
            <div className="flex items-center gap-3 rounded-lg border border-[#1B4965] bg-[#05131F]/85 px-2.5 py-1">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-critical" /> Urgent
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-warning" /> High
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#2DD4BF]" /> Routine
              </span>
              {coords && (
                <span className="inline-flex items-center gap-1 text-[#2DD4BF] border-l border-[#1B4965] pl-2 font-mono">
                  GPS: {coords.lat.toFixed(3)}, {coords.lon.toFixed(3)}
                </span>
              )}
            </div>

            <div className="inline-flex rounded-lg border border-[#1B4965] bg-[#05131F]/85 overflow-hidden font-bold">
              <button type="button" onClick={() => setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))} className="px-2 py-1 hover:bg-[#0D2B3E]" aria-label="Zoom in">+</button>
              <button type="button" onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.1).toFixed(2)))} className="px-2 py-1 border-l border-[#1B4965] hover:bg-[#0D2B3E]" aria-label="Zoom out">-</button>
            </div>
          </div>

          {/* Honest Provider Fallback with Reported Incident Cards */}
          <div className="relative z-10">
            <MapUnavailableState
              incidents={locatedIncidents}
              selectedIncident={selected}
              onSelectIncident={setSelectedId}
              onOpenIncident={onOpenIncident}
            />
          </div>
        </div>
      )}
    </section>
  );
}
