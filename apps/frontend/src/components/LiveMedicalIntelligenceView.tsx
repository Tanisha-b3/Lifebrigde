import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Car,
  CloudRain,
  FileText,
  HeartPulse,
  Layers,
  MapPin,
  Megaphone,
  Newspaper,
  Radio,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useLiveContext } from "../useLiveContext";
import type { IncidentRecord } from "../types/incident";
import {
  IntelligenceHero,
  IntelligenceMetricCard,
  WorkspaceTabs,
  formatAge,
} from "./intelligence/shared";
import {
  IntelligenceFeed,
  ProviderStatusCard,
  SituationMap,
  SituationSummary,
  SourceTransparencyDrawer,
  WeatherIntelligenceCard,
} from "./intelligence/LiveIntelligenceWidgets";
import {
  CareGuidancePanel,
  ClinicalSafetyBanner,
  HandoverPreview,
  MedicalIncidentSelector,
  PatientOverview,
} from "./intelligence/MedicalIntelligenceWidgets";

type Tab = "live" | "medical";
type Feed = "all" | "weather" | "traffic" | "alert" | "news";
type MedTab = "insights" | "handover" | "guidance";

interface Props {
  incidents: IncidentRecord[];
  initialTab: Tab;
  onOpenIncident: (id: string) => void;
}

export function LiveMedicalIntelligenceView({ incidents, initialTab, onOpenIncident }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [feed, setFeed] = useState<Feed>("all");
  const [medTab, setMedTab] = useState<MedTab>("insights");
  const medical = incidents.filter((i) => i.category === "medical" || i.category === "road_safety");
  const [selectedId, setSelectedId] = useState(medical[0]?.id ?? "");
  const [copied, setCopied] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | undefined>();
  const [geoError, setGeoError] = useState<string | null>(null);

  const place = incidents.find((i) => i.location && i.location !== "Not specified")?.location;
  const ctx = useLiveContext(place, coords);
  const feeds = ctx.data?.items ?? [];
  const inc = medical.find((i) => i.id === selectedId) ?? medical[0];

  const items = useMemo(
    () =>
      feeds.filter((f) =>
        feed === "all" ? true : feed === "alert" ? f.type === "alert" || f.type === "safety" : f.type === feed,
      ),
    [feed, feeds],
  );

  const newsAll = feeds.filter((f) => f.type === "news");
  const weather = feeds.find((f) => f.type === "weather");
  const traffic = feeds.find((f) => f.type === "traffic");
  const alerts = feeds.filter((f) => f.type === "alert");

  const highCount = incidents.filter((i) => i.priority === "urgent" || i.priority === "high").length;
  const awaitingCount = incidents.filter((i) => i.actionStatusSummary === "Awaiting approval").length;
  const worst = incidents.some((i) => i.priority === "urgent")
    ? "urgent"
    : incidents.some((i) => i.priority === "high")
      ? "high"
      : "routine";

  const selectedCity = ctx.data?.place.name ?? place ?? "Bengaluru";
  const locations = [...new Set(incidents.map((i) => i.location).filter((l) => l && l !== "Not specified"))];

  function locateMe() {
    setGeoError(null);
    if (!("geolocation" in navigator)) return setGeoError("Location is not supported in this browser.");
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => setGeoError("Location permission denied. Using selected city instead."),
      { timeout: 8000 },
    );
  }

  const handover = inc
    ? [
        `LIFEBRIDGE AI — EMERGENCY HANDOVER BRIEF (${inc.id})`,
        `Priority: ${inc.priority.toUpperCase()} | Location: ${inc.location}`,
        `Patient / affected: ${inc.peopleAffected}`,
        `Summary: ${inc.summary}`,
        `Reported symptoms: ${inc.extraction?.symptoms.join(", ") || "not extracted"}`,
        `History: ${inc.extraction?.medical_history.join(", ") || "not extracted"}`,
        `Medications: ${inc.extraction?.medications.join(", ") || "not extracted"}`,
        `Missing info: ${inc.missingInformation.join("; ") || "none flagged"}`,
        `Verified official facts: ${inc.facts.filter((f) => f.detailedStatus === "Verified").length} of ${inc.facts.length}`,
        `Note: Non-diagnostic summary for clinician review. All user/document facts require confirmation.`,
      ].join("\n")
    : "";

  function copyHandover() {
    void navigator.clipboard?.writeText(handover);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadHandover() {
    const url = URL.createObjectURL(new Blob([handover], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${inc?.id ?? "handover"}-handover.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Workspace Switcher */}
      <WorkspaceTabs active={tab} onChange={setTab} />

      {tab === "live" ? (
        <div className="space-y-5">
          {/* 1. Cinematic Intelligence Header */}
          <IntelligenceHero
            variant="live"
            eyebrow="SITUATIONAL INTELLIGENCE"
            headline="Stay informed. Stay prepared."
            description="Real-world signals, source-tracked updates and actionable intelligence for safer decisions."
            rightControls={
              <div className="flex flex-col items-start lg:items-end gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2DD4BF]/35 bg-[#05131F]/80 px-3 py-1 font-semibold text-[#E0F7FA]">
                    <MapPin className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
                    <span>{selectedCity}</span>
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">
                    {ctx.data
                      ? `Updated ${formatAge(ctx.data.fetchedAt)}`
                      : ctx.isError
                        ? "Feeds unavailable"
                        : "Syncing feeds…"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void ctx.refetch()}
                    disabled={ctx.isFetching}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#1B4965] bg-[#0D2B3E] px-3 py-1.5 text-xs font-semibold text-[#E0F7FA] hover:border-[#2DD4BF] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${ctx.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
                    <span>Refresh feeds</span>
                  </button>
                  <button
                    type="button"
                    onClick={locateMe}
                    className="inline-flex items-center gap-1.5 rounded-xl lb-gradient-electric px-3 py-1.5 text-xs font-bold text-[#081C2C] hover:opacity-95"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{coords ? "Location authorized" : "Use my location"}</span>
                  </button>
                </div>
                {geoError && <span role="status" className="text-[11px] text-amber-300">{geoError}</span>}
              </div>
            }
          />

          {/* 3. Intelligence KPI Strip */}
          <section aria-label="Live intelligence metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <IntelligenceMetricCard
              icon={Radio}
              value={feeds.length}
              label="Sources monitored"
              tone="teal"
              subtext={`${feeds.filter((f) => f.status === "live").length} live · ${newsAll.length} unverified`}
            />
            <IntelligenceMetricCard
              icon={AlertTriangle}
              value={highCount}
              label="High priority cases"
              tone="red"
              subtext={highCount > 0 ? "Reported incidents" : "No urgent escalations"}
            />
            <IntelligenceMetricCard
              icon={Newspaper}
              value={newsAll.length}
              label="Unverified news items"
              tone="amber"
              subtext="Automated · confirm locally"
            />
            <IntelligenceMetricCard
              icon={Layers}
              value={awaitingCount}
              label="Awaiting approval"
              tone="blue"
              subtext="Human review gate"
            />
          </section>

          {ctx.isError && !ctx.data && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50/80 dark:border-red-900/50 dark:bg-red-950/30 p-4 text-xs text-critical flex items-center justify-between gap-3">
              <span>Live context could not be loaded. Emergency numbers still work: 112, 108.</span>
              <button
                type="button"
                onClick={() => void ctx.refetch()}
                className="rounded-lg bg-critical px-3 py-1.5 font-semibold text-white"
              >
                Retry
              </button>
            </div>
          )}

          {/* 4. Top Bento Row: 7-Col Map + 5-Col Weather & Providers */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7">
              <SituationMap
                incidents={incidents}
                selectedCity={selectedCity}
                coords={coords}
                onOpenIncident={onOpenIncident}
              />
            </div>

            <div className="xl:col-span-5 space-y-3">
              <WeatherIntelligenceCard item={weather} loading={ctx.isLoading} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ProviderStatusCard
                  icon={CloudRain}
                  name="Weather"
                  statusLabel={ctx.isLoading ? "Loading" : weather?.status === "live" ? "Live" : weather?.status === "cached" ? "Cached" : "Unavailable"}
                  statusTone={weather?.status === "live" ? "live" : weather?.status === "cached" ? "cached" : "unavailable"}
                  freshness={weather ? formatAge(weather.observedAt ?? weather.updatedAt) : "—"}
                  summary={weather?.detail ?? "Model data unavailable."}
                  source={weather?.source ?? "Open-Meteo"}
                  loading={ctx.isLoading}
                />
                <ProviderStatusCard
                  icon={Car}
                  name="Traffic"
                  statusLabel={traffic?.status === "live" ? "Live" : "Unavailable"}
                  statusTone={traffic?.status === "live" ? "live" : "unavailable"}
                  freshness="Not connected"
                  summary="Provider key required (TomTom, HERE or Google Maps)."
                  source="Not connected"
                  loading={ctx.isLoading}
                />
                <ProviderStatusCard
                  icon={Megaphone}
                  name="Official Alerts"
                  statusLabel={alerts.length > 0 ? "Live" : "No data"}
                  statusTone={alerts.length > 0 ? "live" : "unavailable"}
                  freshness={ctx.data ? formatAge(ctx.data.fetchedAt) : "—"}
                  summary={alerts[0]?.detail ?? "No alerts returned by GDACS or USGS."}
                  source="GDACS / USGS"
                  loading={ctx.isLoading}
                />
                <ProviderStatusCard
                  icon={Newspaper}
                  name="News"
                  statusLabel={newsAll.length > 0 ? "Unverified" : "No data"}
                  statusTone={newsAll.length > 0 ? "unverified" : "unavailable"}
                  freshness={newsAll[0] ? formatAge(newsAll[0].observedAt ?? newsAll[0].updatedAt) : "—"}
                  summary={newsAll.length > 0 ? `${newsAll.length} automated reports retrieved (unverified).` : "No reports retrieved."}
                  source="Google News RSS"
                  loading={ctx.isLoading}
                />
              </div>
            </div>
          </div>

          {/* Bottom Bento Row: 8-Col Intelligence Feed + 4-Col Situation Summary */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-8">
              <IntelligenceFeed
                items={items}
                feed={feed}
                onFeedChange={setFeed}
                selectedCity={selectedCity}
                loading={ctx.isLoading}
              />
            </div>
            <div className="xl:col-span-4">
              <SituationSummary
                worstPriority={worst}
                weatherDetail={weather?.detail}
                trafficDetail={traffic?.detail}
                locationsCount={locations.length}
              />
            </div>
          </div>

          {/* 11. Collapsible Source Transparency Drawer */}
          <SourceTransparencyDrawer
            fetchedAt={ctx.data?.fetchedAt}
            hasWeather={weather?.status === "live"}
            hasAlerts={alerts.length > 0}
            newsCount={newsAll.length}
          />
        </div>
      ) : (
        /* SCREEN 2 — MEDICAL INTELLIGENCE */
        <div className="space-y-5">
          {/* 12. Clinical Intelligence Header */}
          <IntelligenceHero
            variant="medical"
            eyebrow="MEDICAL INTELLIGENCE"
            headline="Clarity when care matters."
            description="Non-diagnostic patient insights, structured medical information and safer handover support."
          />

          {!inc ? (
            <div className="lb-card p-8 text-center space-y-2">
              <Activity className="h-8 w-8 text-brand mx-auto" aria-hidden="true" />
              <div className="text-sm font-bold">No medical incidents yet</div>
              <p className="text-xs text-[var(--lb-muted)]">
                Submit a medical or road-safety incident from Overview to populate this clinical workspace.
              </p>
            </div>
          ) : (
            <>
              {/* 13. Incident Selector */}
              <MedicalIncidentSelector
                incidents={medical}
                selected={inc}
                onSelect={setSelectedId}
                onOpenIncident={onOpenIncident}
              />

              {/* 15. Clinical Safety Banner */}
              <ClinicalSafetyBanner priority={inc.priority} />

              {/* 14. Medical Workspace Sub-Navigation */}
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Medical sections">
                {[
                  { id: "insights" as MedTab, label: "Patient Insights", icon: UserRound },
                  { id: "handover" as MedTab, label: "Handover", icon: FileText },
                  { id: "guidance" as MedTab, label: "Care Guidance", icon: HeartPulse },
                ].map((tItem) => {
                  const Icon = tItem.icon;
                  const active = medTab === tItem.id;
                  return (
                    <button
                      key={tItem.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMedTab(tItem.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "border-[#0D9488] bg-[#E0F7FA] text-brand dark:bg-[#0D2B3E]"
                          : "border-[var(--lb-border)] bg-[var(--lb-card)] text-[var(--lb-muted)] hover:text-[var(--lb-text)]"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{tItem.label}</span>
                    </button>
                  );
                })}
              </div>

              {medTab === "insights" && (
                <PatientOverview
                  incident={inc}
                  onOpenIncident={onOpenIncident}
                  onGenerateHandover={() => setMedTab("handover")}
                />
              )}

              {medTab === "handover" && (
                <HandoverPreview
                  incident={inc}
                  handoverText={handover}
                  copied={copied}
                  onCopy={copyHandover}
                  onDownload={downloadHandover}
                  onOpenIncident={onOpenIncident}
                />
              )}

              {medTab === "guidance" && <CareGuidancePanel incident={inc} />}

              <div className="flex items-center justify-between text-[11px] text-[var(--lb-muted)] pt-1">
                <span>All medical observations are user/document reported and non-diagnostic.</span>
                <button
                  type="button"
                  onClick={() => onOpenIncident(inc.id)}
                  className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open in Incident Results</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
