import { useMemo, useState } from "react";
import {
  Activity,
  ChevronDown,
  ExternalLink,
  Megaphone,
  Newspaper,
  PhoneCall,
  Search,
  ShieldCheck,
} from "lucide-react";
import { DataStatusPill, PriorityBadge } from "../StatusBadges";
import { formatAge, type LiveFeedItem } from "./shared";

function computeGeographicRelevance(item: LiveFeedItem, selectedCity: string): string {
  const hay = `${item.title} ${item.detail}`.toLowerCase();
  const city = selectedCity.split(",")[0]?.trim().toLowerCase() ?? "";
  if (city && hay.includes(city)) return "Local relevance confirmed";
  if (/anakapalli|bicholim|chennai|mumbai|delhi|hyderabad|pune/i.test(hay)) return "Outside selected city";
  if (/karnataka|maharashtra|tamil nadu|state/i.test(hay)) return "Regional";
  return "Relevance unconfirmed";
}

export function NewsFeedItem({
  item,
  selectedCity,
}: {
  item: LiveFeedItem;
  selectedCity: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const headline = item.title.replace(/\s+-\s+[^-]+$/, "");
  const publisher = item.source.replace(/^Google News \(|\)$/g, "");
  const relevance = computeGeographicRelevance(item, selectedCity);

  return (
    <li className="py-3 first:pt-1 last:pb-1 space-y-1.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--lb-muted)] mb-1">
            <Newspaper className="h-3.5 w-3.5 text-brand shrink-0" aria-hidden="true" />
            <span className="font-semibold text-[var(--lb-text)]">{publisher}</span>
            <span>·</span>
            <span>{formatAge(item.observedAt ?? item.updatedAt)}</span>
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-warning dark:bg-amber-950/40">
              Unverified
            </span>
            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-[var(--lb-muted)]">
              {relevance}
            </span>
          </div>
          <h3 className="text-xs sm:text-sm font-semibold leading-snug text-[var(--lb-text)]">
            {headline}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-lg border border-[var(--lb-border)] px-2 py-1 text-[11px] font-medium hover:border-brand"
          >
            {expanded ? "Hide" : "Details"}
          </button>
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${headline} in new tab`}
              className="p-1.5 rounded-lg border border-[var(--lb-border)] text-brand hover:border-brand"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {expanded && (
        <p className="rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-2.5 text-xs text-[var(--lb-muted)]">
          {item.detail}
        </p>
      )}
    </li>
  );
}

export function IntelligenceFeed({
  items,
  feed,
  onFeedChange,
  selectedCity,
  loading,
}: {
  items: LiveFeedItem[];
  feed: "all" | "weather" | "traffic" | "alert" | "news";
  onFeedChange: (f: "all" | "weather" | "traffic" | "alert" | "news") => void;
  selectedCity: string;
  loading: boolean;
}) {
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const base = items.filter((f) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return f.title.toLowerCase().includes(q) || f.detail.toLowerCase().includes(q) || f.source.toLowerCase().includes(q);
    });
    return [...base].sort((a, b) => {
      const ta = Date.parse(a.observedAt ?? a.updatedAt ?? "") || 0;
      const tb = Date.parse(b.observedAt ?? b.updatedAt ?? "") || 0;
      return tb - ta;
    });
  }, [items, search]);

  const newsItems = filtered.filter((f) => f.type === "news");
  const visibleNews = showAll ? newsItems : newsItems.slice(0, 4);

  return (
    <section className="lb-card p-5 space-y-3 shadow-subtle">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Newspaper className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Intelligence Feed</span>
            <span className="rounded-full bg-[var(--lb-bg)] border border-[var(--lb-border)] px-2 py-0.5 text-[11px] font-semibold text-[var(--lb-muted)]">
              {filtered.length} reports
            </span>
          </h2>
        </div>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-[var(--lb-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter headlines…"
            aria-label="Filter intelligence feed"
            className="rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] pl-7 pr-2.5 py-1 text-xs w-44 focus:border-brand outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Feed filter">
        {(
          [
            { id: "all", label: "All feeds" },
            { id: "weather", label: "Weather" },
            { id: "traffic", label: "Traffic" },
            { id: "alert", label: "Public alerts" },
            { id: "news", label: "News" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={feed === tab.id}
            onClick={() => onFeedChange(tab.id)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              feed === tab.id
                ? "border-brand bg-[#E0F7FA] text-brand dark:bg-[#0D2B3E]"
                : "border-[var(--lb-border)] bg-[var(--lb-card)] text-[var(--lb-muted)] hover:text-[var(--lb-text)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2.5 animate-pulse">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : newsItems.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--lb-border)] p-4 text-xs text-[var(--lb-muted)] text-center">
          No matching reports in this feed filter.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-[var(--lb-border)]">
            {visibleNews.map((item) => (
              <NewsFeedItem key={item.id} item={item} selectedCity={selectedCity} />
            ))}
          </ul>
          {newsItems.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
              className="text-xs font-semibold text-brand hover:underline"
            >
              {showAll ? "Show fewer reports" : `Show all ${newsItems.length} reports`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export function SituationSummary({
  worstPriority,
  weatherDetail,
  trafficDetail,
  locationsCount,
}: {
  worstPriority: "urgent" | "high" | "routine";
  weatherDetail?: string;
  trafficDetail?: string;
  locationsCount: number;
}) {
  return (
    <div className="space-y-4">
      <section className="lb-card p-4 space-y-3 shadow-subtle">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Situation at a Glance</span>
          </h2>
        </div>
        <p className="text-[11px] text-[var(--lb-muted)]">
          Risk level reflects your reported incidents, not city-wide status.
        </p>
        <dl className="divide-y divide-[var(--lb-border)] text-xs">
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-[var(--lb-muted)]">Risk level (your incidents)</dt>
            <dd>
              <PriorityBadge priority={worstPriority} />
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-[var(--lb-muted)]">Weather</dt>
            <dd className="text-right font-medium truncate max-w-[180px]">{weatherDetail ?? "Unavailable"}</dd>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-[var(--lb-muted)]">Traffic</dt>
            <dd className="text-right font-medium text-[var(--lb-muted)]">
              {trafficDetail && !/not connected/i.test(trafficDetail) ? trafficDetail : "Unavailable"}
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-[var(--lb-muted)]">Locations affected</dt>
            <dd className="font-bold tabular-nums">{locationsCount}</dd>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-[var(--lb-muted)]">Response teams</dt>
            <dd className="font-medium text-[var(--lb-muted)]">Not connected</dd>
          </div>
        </dl>
      </section>

      <section className="lb-card p-4 space-y-2.5 shadow-subtle">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Public Safety Reference</span>
          </h3>
          <DataStatusPill status="cached" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a
            href="tel:112"
            className="rounded-xl border border-red-200 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/30 p-2.5 flex items-center justify-between text-xs font-bold text-critical hover:bg-red-100/70"
          >
            <span>National: 112</span>
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <a
            href="tel:108"
            className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5 flex items-center justify-between text-xs font-bold text-[var(--lb-text)] hover:border-brand"
          >
            <span>Ambulance: 108</span>
            <PhoneCall className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          </a>
        </div>
        <p className="text-[10px] text-[var(--lb-muted)]">
          Cached static reference. Verify local numbers before relying on them. LifeBridge AI never contacts emergency services automatically.
        </p>
      </section>
    </div>
  );
}

export function SourceTransparencyDrawer({
  fetchedAt,
  hasWeather,
  hasAlerts,
  newsCount,
}: {
  fetchedAt?: string;
  hasWeather: boolean;
  hasAlerts: boolean;
  newsCount: number;
}) {
  const [open, setOpen] = useState(false);

  const providers = [
    { name: "Open-Meteo", role: "Weather model data", status: hasWeather ? "Live" : "Unavailable" },
    { name: "GDACS", role: "Global disaster alerts", status: hasAlerts ? "Live" : "No active alerts returned" },
    { name: "USGS", role: "Earthquake feeds", status: hasAlerts ? "Live" : "No active alerts returned" },
    { name: "News Provider", role: "Automated, unverified reports", status: newsCount > 0 ? `${newsCount} unverified` : "No data" },
    { name: "Traffic Provider", role: "Live corridor congestion", status: "Not connected" },
  ];

  return (
    <div className="lb-card overflow-hidden shadow-subtle">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--lb-bg)] transition-colors"
      >
        <div className="flex items-center gap-2 text-xs font-bold">
          <Megaphone className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>Data Sources &amp; Transparency</span>
          {fetchedAt && (
            <span className="font-normal text-[11px] text-[var(--lb-muted)]">
              · Last retrieved {formatAge(fetchedAt)}
            </span>
          )}
        </div>
        <ChevronDown className={`h-4 w-4 text-[var(--lb-muted)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-[var(--lb-border)] space-y-3 text-xs">
          <p className="text-[var(--lb-muted)]">
            Only the selected city name (or authorized coordinates) is sent to contextual providers. Automated news is unverified and must be confirmed with official sources.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {providers.map((p) => (
              <div key={p.name} className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-2.5 space-y-0.5">
                <div className="font-bold text-[var(--lb-text)]">{p.name}</div>
                <div className="text-[11px] text-[var(--lb-muted)]">{p.role}</div>
                <div className="text-[10px] font-semibold text-brand pt-0.5">{p.status}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
