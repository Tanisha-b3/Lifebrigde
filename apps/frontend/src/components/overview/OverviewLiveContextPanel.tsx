import type { LucideIcon } from "lucide-react";
import { Activity, RefreshCw } from "lucide-react";
import type { ContextFeedItem } from "../../types/incident";
import { DataStatusPill } from "../StatusBadges";

export interface LiveContextRow {
  key: string;
  icon: LucideIcon;
  title: string;
  item?: ContextFeedItem | null;
  fallback: string;
}

export function OverviewLiveContextPanel({
  placeName,
  dataUpdatedAt,
  isLoading,
  isFetching,
  isError,
  hasData,
  rows,
  onRefetch,
}: {
  placeName?: string;
  dataUpdatedAt: number;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  hasData: boolean;
  rows: LiveContextRow[];
  onRefetch: () => void;
}) {
  return (
    <aside className="xl:col-span-4 lb-card p-5 space-y-3 shadow-subtle">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Live Context</span>
          </h2>
          <p className="text-[11px] text-[var(--lb-muted)] mt-0.5">
            Real-world intelligence around your location.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefetch}
          disabled={isFetching}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] px-2.5 py-1 text-[11px] font-semibold text-brand hover:border-brand disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>{isFetching ? "Syncing" : "Refresh"}</span>
        </button>
      </div>

      <div className="text-[11px] text-[var(--lb-muted)] flex items-center justify-between border-b border-[var(--lb-border)] pb-2">
        <span>{hasData && placeName ? placeName : "Location context"}</span>
        <span>
          {dataUpdatedAt > 0
            ? `Updated ${new Date(dataUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
            : isError
              ? "Unavailable"
              : "Syncing…"}
        </span>
      </div>

      {isLoading ? (
        <div className="divide-y divide-[var(--lb-border)]">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="py-3 flex items-center gap-3 animate-pulse">
              <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-slate-700 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700" />
                <div className="h-2.5 w-44 rounded bg-slate-200 dark:bg-slate-700" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div role="status" className="rounded-xl border border-dashed border-[var(--lb-border)] p-4 text-xs text-[var(--lb-muted)] space-y-2.5">
          <p>Live context could not be loaded. Emergency numbers still work: 112, 108.</p>
          <button
            type="button"
            onClick={onRefetch}
            className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
          >
            Retry Live Context
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[var(--lb-border)]">
          {rows.map((row) => {
            const Icon = row.icon;
            const item = row.item;
            return (
              <div key={row.key} className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-lg bg-[var(--lb-bg)] border border-[var(--lb-border)] flex items-center justify-center shrink-0 text-brand">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--lb-text)]">{row.title}</div>
                    <p className="text-[11px] text-[var(--lb-muted)] line-clamp-2 mt-0.5">
                      {item ? item.detail : row.fallback}
                    </p>
                    {item?.source && (
                      <div className="text-[10px] text-[var(--lb-muted)] mt-0.5 truncate">
                        Source: {item.source}
                      </div>
                    )}
                  </div>
                </div>
                <DataStatusPill status={item?.status ?? "unavailable"} />
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
