import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  History,
  Layers,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { IncidentRecord } from "../types/incident";
import { PriorityBadge, VerificationBadge } from "./StatusBadges";

interface AnalyticsAndHistoryViewProps {
  mode: "history" | "analytics";
  incidents: IncidentRecord[];
  onViewIncident: (id: string) => void;
}

const PALETTE = ["#0D9488", "#081C2C", "#2DD4BF", "#D97706", "#DC2626"];

export function AnalyticsAndHistoryView({ mode, incidents, onViewIncident }: AnalyticsAndHistoryViewProps) {
  const [activeTab, setActiveTab] = useState<"analytics" | "history">(mode);
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("all");
  const [sev, setSev] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const filtered = useMemo(
    () =>
      incidents.filter((i) => {
        if (cat !== "all" && i.category !== cat) return false;
        if (sev !== "all" && i.priority !== sev) return false;
        if (
          search &&
          !i.title.toLowerCase().includes(search.toLowerCase()) &&
          !i.id.toLowerCase().includes(search.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [incidents, cat, sev, search],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};
    incidents.forEach((i) => {
      counts[i.category] = (counts[i.category] ?? 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name: name.replace("_", " "), value }));
  }, [incidents]);

  const trendData = useMemo(() => {
    return incidents
      .slice()
      .reverse()
      .map((inc, idx) => ({
        label: inc.id.slice(-4),
        ms: inc.processingMs,
        index: idx + 1,
      }));
  }, [incidents]);

  const stats = useMemo(() => {
    const total = incidents.length;
    const verified = incidents.filter(
      (i) => i.verificationSummary === "Verified" || i.verificationSummary === "Partially verified",
    ).length;
    const verificationRate = total ? Math.round((verified / total) * 100) : 0;
    const avgMs = total ? Math.round(incidents.reduce((s, i) => s + i.processingMs, 0) / total) : 0;
    const totalActions = incidents.reduce((s, i) => s + i.actions.length, 0);
    const doneActions = incidents.reduce(
      (s, i) => s + i.actions.filter((a) => a.status === "prepared" || a.status === "completed").length,
      0,
    );
    const completionRate = totalActions ? Math.round((doneActions / totalActions) * 100) : 0;

    const urgent = incidents.filter((i) => i.priority === "urgent").length;
    const high = incidents.filter((i) => i.priority === "high").length;
    const routine = incidents.filter((i) => i.priority === "routine").length;

    return { total, verificationRate, avgMs, completionRate, urgent, high, routine };
  }, [incidents]);

  function exportHistory() {
    const json = JSON.stringify(filtered, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lifebridge-incidents-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Analytics &amp; Incident History</h1>
          <p className="text-xs text-[var(--lb-muted)]">
            Computed from actual incidents tracked in this session — zero fabricated statistics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("analytics")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              activeTab === "analytics"
                ? "bg-brand text-white"
                : "bg-[var(--lb-card)] border border-[var(--lb-border)] text-[var(--lb-muted)]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Analytics</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              activeTab === "history"
                ? "bg-brand text-white"
                : "bg-[var(--lb-card)] border border-[var(--lb-border)] text-[var(--lb-muted)]"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Incident History</span>
          </button>
        </div>
      </div>

      {/* 4 Tinted KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-teal-100 bg-teal-50/50 dark:border-teal-900/40 dark:bg-teal-950/20 p-4 flex items-center gap-3.5 shadow-subtle">
          <div className="h-10 w-10 rounded-full bg-teal-100 text-brand flex items-center justify-center shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-2xl font-bold leading-none">{stats.total}</div>
            <div className="text-xs text-[var(--lb-muted)] mt-1">Total Incidents</div>
          </div>
        </div>

        <div className="rounded-2xl border border-red-100 bg-red-50/50 dark:border-red-900/40 dark:bg-red-950/20 p-4 flex items-center gap-3.5 shadow-subtle">
          <div className="h-10 w-10 rounded-full bg-red-100 text-critical flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-2xl font-bold leading-none">{stats.verificationRate}%</div>
            <div className="text-xs text-[var(--lb-muted)] mt-1">Verification Rate</div>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20 p-4 flex items-center gap-3.5 shadow-subtle">
          <div className="h-10 w-10 rounded-full bg-amber-100 text-warning flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-2xl font-bold leading-none">{(stats.avgMs / 1000).toFixed(2)}s</div>
            <div className="text-xs text-[var(--lb-muted)] mt-1">Avg. Processing Time</div>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 dark:border-emerald-900/40 dark:bg-emerald-950/20 p-4 flex items-center gap-3.5 shadow-subtle">
          <div className="h-10 w-10 rounded-full bg-emerald-100 text-verified flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-2xl font-bold leading-none">{stats.completionRate}%</div>
            <div className="text-xs text-[var(--lb-muted)] mt-1">Action Completion</div>
          </div>
        </div>
      </div>

      {/* 3-Column Charts Row */}
      {activeTab === "analytics" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Donut Chart */}
          <div className="lg:col-span-4 lb-card p-4 space-y-2 shadow-subtle">
            <h2 className="text-sm font-bold">Incidents by Category</h2>
            {categoryData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-[var(--lb-muted)]">
                No category data yet.
              </div>
            ) : (
              <div className="h-48 flex items-center">
                <ResponsiveContainer width="55%" height="100%">
                  <PieChart>
                    <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={3}>
                      {categoryData.map((_, idx) => (
                        <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="w-[45%] space-y-1.5 text-xs">
                  {categoryData.map((d, idx) => (
                    <div key={d.name} className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1.5 capitalize truncate">
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: PALETTE[idx % PALETTE.length] }} />
                        <span className="truncate">{d.name}</span>
                      </span>
                      <span className="font-semibold">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Processing Latency Trend */}
          <div className="lg:col-span-5 lb-card p-4 space-y-2 shadow-subtle">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-brand" />
              <span>Processing Latency (ms)</span>
            </h2>
            {trendData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-[var(--lb-muted)]">
                Submit incidents to view processing latency trends.
              </div>
            ) : (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="lbTealArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2DD4BF" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#0D9488" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="ms" stroke="#0D9488" fill="url(#lbTealArea)" strokeWidth={2.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Severity Distribution */}
          <div className="lg:col-span-3 lb-card p-4 space-y-3 shadow-subtle">
            <h2 className="text-sm font-bold">Severity Distribution</h2>
            {[
              { label: "Urgent", count: stats.urgent, color: "bg-critical" },
              { label: "High", count: stats.high, color: "bg-warning" },
              { label: "Routine", count: stats.routine, color: "bg-brand" },
            ].map((row) => {
              const pct = stats.total ? Math.round((row.count / stats.total) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium">{row.label}</span>
                    <span className="text-[var(--lb-muted)]">
                      {pct}% ({row.count})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Incident History Table */}
      <section className="lb-card p-4 sm:p-5 space-y-3.5 shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <History className="h-4 w-4 text-brand" />
            <span>Incident History</span>
          </h2>
          <button
            type="button"
            onClick={exportHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lb-border)] px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-3.5 w-3.5 text-[var(--lb-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by ID, title, or keyword…"
              className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={cat}
            onChange={(e) => {
              setCat(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
          >
            <option value="all">All Categories</option>
            <option value="medical">Medical</option>
            <option value="disaster">Disaster</option>
            <option value="road_safety">Road Safety</option>
          </select>
          <select
            value={sev}
            onChange={(e) => {
              setSev(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 text-xs"
          >
            <option value="all">All Severities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="routine">Routine</option>
          </select>
        </div>

        {paged.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--lb-border)] p-6 text-center text-xs text-[var(--lb-muted)]">
            No matching incidents found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--lb-border)] text-[var(--lb-muted)]">
                  <th className="py-2 pr-3 font-semibold">Incident ID</th>
                  <th className="py-2 pr-3 font-semibold">Title</th>
                  <th className="py-2 pr-3 font-semibold">Category</th>
                  <th className="py-2 pr-3 font-semibold">Severity</th>
                  <th className="py-2 pr-3 font-semibold">Verification</th>
                  <th className="py-2 pr-3 font-semibold">Action Status</th>
                  <th className="py-2 pr-3 font-semibold">Created</th>
                  <th className="py-2 text-right font-semibold">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--lb-border)]">
                {paged.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-mono font-semibold whitespace-nowrap">{inc.id}</td>
                    <td className="py-2.5 pr-3 font-medium max-w-[200px] truncate">{inc.title}</td>
                    <td className="py-2.5 pr-3 capitalize whitespace-nowrap">{inc.category.replace("_", " ")}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <PriorityBadge priority={inc.priority} />
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <VerificationBadge status={inc.verificationSummary} />
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className="inline-block whitespace-nowrap rounded-full bg-teal-50 dark:bg-teal-950/40 px-2.5 py-0.5 text-[11px] font-medium text-brand">
                        {inc.actionStatusSummary}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--lb-muted)] whitespace-nowrap">
                      {new Date(inc.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onViewIncident(inc.id)}
                        aria-label={`View ${inc.id}`}
                        className="p-1.5 rounded-lg hover:bg-teal-50 text-brand"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-[var(--lb-muted)]">
          <span>
            Showing {paged.length} of {filtered.length} incidents
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-[var(--lb-border)] px-2.5 py-1 disabled:opacity-40"
            >
              Prev
            </button>
            <span>
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[var(--lb-border)] px-2.5 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
