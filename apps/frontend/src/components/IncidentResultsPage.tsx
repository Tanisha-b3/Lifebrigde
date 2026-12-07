import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ClipboardList, Clock, FileText, Layers, MapPin, PanelLeftOpen, ShieldCheck, X, Zap } from "lucide-react";
import type { Lang } from "../i18n";
import type { EvidenceItem, IncidentAction, IncidentRecord } from "../types/incident";
import { ActionApprovalModal, ResponseActionPanel } from "./incident/Actions";
import { COPY } from "./incident/copy";
import { EvidenceExplorer, type TraceNote } from "./incident/Evidence";
import { FollowUpQuestionsPanel } from "./incident/FollowUpPanel";
import { ExtractedFactCard, VerificationSummary, verificationCounts } from "./incident/FactsAndVerification";
import { IncidentContextMetrics, IntelligenceFlowGraph, type Stage } from "./incident/FlowGraph";
import { CriticalSafetyBanner, EmergencyAssistanceControl, IncidentCommandHeader } from "./incident/Header";
import {
  AIAnalyzedSummary,
  SafetyGuidancePanel,
  StructuredIntelligenceGrid,
} from "./incident/Intelligence";
import {
  buildTimeline,
  closestSentence,
  computeAssessment,
  deriveTitle,
  evidenceForFact,
  evidenceLabel,
  extractSignals,
  factLabel,
  guidanceFor,
  incidentText,
  relatedFactsForAction,
  reportedMetrics,
} from "./incident/signals";
import { IncidentReportPreview, IncidentTimeline } from "./incident/TimelineAndReport";
import { useDialog } from "./incident/useDialog";
import { VerificationBadge } from "./StatusBadges";

interface IncidentResultsPageProps {
  lang: Lang;
  incident: IncidentRecord;
  onBack: () => void;
  onApproveAction: (incidentId: string, actionId: string) => Promise<void> | void;
  onUpdateFact: (incidentId: string, factId: string, newText: string) => void;
  onOpenVerification: () => void;
  /** Persists a confirmed incident location. */
  onConfirmLocation?: (incidentId: string, location: string) => Promise<void> | void;
}

type Tab = "results" | "evidence" | "actions" | "timeline" | "verification";
const TABS: Tab[] = ["results", "evidence", "actions", "timeline", "verification"];

function initialTab(): Tab {
  const h = typeof window !== "undefined" ? window.location.hash.replace("#", "") : "";
  return (TABS as string[]).includes(h) ? (h as Tab) : "results";
}

function bannerLine(lang: Lang, ids: Set<string>, effective: string): string {
  const rescue = ids.has("stranded_people") || ids.has("rescue_requested") || ids.has("trapped_or_drowning");
  const flood = ids.has("flood_hazard") || ids.has("water_level_reported");
  if (flood && rescue) {
    return lang === "hi"
      ? "कमज़ोर निवासियों के फंसे होने की सूचना है। तुरंत आपातकालीन बचाव सहायता माँगें।"
      : "Vulnerable residents are reportedly stranded. Seek emergency rescue assistance immediately.";
  }
  if (ids.has("fire_or_smoke")) {
    return lang === "hi"
      ? "आग या धुएँ की सूचना है। सुरक्षित हों तो जगह छोड़ें और आपातकालीन सेवाओं को कॉल करें।"
      : "Fire or smoke was reported. Leave if it is safe and contact emergency services.";
  }
  if (effective === "urgent") {
    return lang === "hi"
      ? "इस रिपोर्ट में आपातकालीन संकेत मिले हैं। अभी आपातकालीन सहायता लें।"
      : "Emergency indicators were found in this report. Seek emergency assistance now.";
  }
  return lang === "hi" ? "इस रिपोर्ट में गंभीर संकेत हैं। जल्द सहायता लें।" : "This report contains serious indicators. Seek help soon.";
}

export function IncidentResultsPage({
  lang,
  incident,
  onBack,
  onApproveAction,
  onUpdateFact,
  onOpenVerification,
  onConfirmLocation,
}: IncidentResultsPageProps) {
  const c = COPY[lang];
  const [tab, setTabState] = useState<Tab>(initialTab);
  const [selectedFactId, setSelectedFactId] = useState<string | null>(null);
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);
  const [showAllFacts, setShowAllFacts] = useState(false);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);
  const [approving, setApproving] = useState<IncidentAction | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [report, setReport] = useState<"share" | "export" | null>(null);
  const [locDialog, setLocDialog] = useState(false);
  const [locConfirmed, setLocConfirmed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [flash, setFlash] = useState<"facts" | "actions" | null>(null);
  const [announce, setAnnounce] = useState("");
  const originals = useRef(new Map<string, string>());
  const [, force] = useState(0);

  const setTab = useCallback((t: Tab) => {
    setTabState(t);
    try {
      window.history.replaceState(null, "", `#${t}`);
    } catch {
      /* the hash is only a convenience for deep links */
    }
  }, []);

  useEffect(() => {
    setSelectedFactId(null);
    setSelectedActionId(null);
    setLocConfirmed(false);
  }, [incident.id]);

  /* ---- derived intelligence ---- */
  const assessment = useMemo(() => computeAssessment(incident), [incident]);
  const text = useMemo(() => incidentText(incident), [incident]);
  const signals = useMemo(() => extractSignals(text), [text]);
  const { metrics } = useMemo(() => reportedMetrics(incident, text), [incident, text]);
  const title = useMemo(() => deriveTitle(incident, assessment, text), [incident, assessment, text]);
  const guidance = useMemo(() => guidanceFor(incident, assessment, lang), [incident, assessment, lang]);
  const guidanceFromEngine = guidance !== incident.immediateGuidance;
  const timeline = useMemo(() => buildTimeline(incident, assessment), [incident, assessment]);
  const counts = verificationCounts(incident);
  const visibleActions = incident.actions.filter((a) => a.type !== "emergency_call");
  const pending = visibleActions.filter((a) => a.status === "pending_approval").length;
  const needsLocationConfirm =
    !locConfirmed &&
    Boolean(incident.location) &&
    incident.location !== "Not specified" &&
    (!incident.locationConfirmed || incident.warnings.some((w) => /confirm your location/i.test(w)));
  const otherWarnings = incident.warnings.filter((w) => !/confirm your location/i.test(w));

  /* ---- traceability ---- */
  const selectedFact = incident.facts.find((f) => f.id === selectedFactId) ?? null;
  const selectedAction = incident.actions.find((a) => a.id === selectedActionId) ?? null;

  const { highlightedEvidence, notes } = useMemo(() => {
    const ids = new Set<string>();
    const map = new Map<string, TraceNote>();
    if (selectedFact) {
      const label = factLabel(incident.facts.indexOf(selectedFact));
      for (const ev of evidenceForFact(selectedFact, incident.evidence)) {
        ids.add(ev.id);
        map.set(ev.id, {
          reason: `Cited by ${label}`,
          sourceRef: selectedFact.source,
          status: selectedFact.detailedStatus,
          sentence: ev.content ? closestSentence(ev.content, selectedFact.fact) : null,
        });
      }
    } else if (selectedAction) {
      const idx = visibleActions.indexOf(selectedAction);
      for (const ev of incident.evidence) {
        if (selectedAction.supportingEvidence.includes(ev.title)) {
          ids.add(ev.id);
          map.set(ev.id, {
            reason: `Supports action ${String(idx + 1).padStart(2, "0")}`,
            sourceRef: "Whole incident",
            status: "The analysis links actions to the whole incident",
            sentence: null,
          });
        }
      }
    }
    return { highlightedEvidence: ids, notes: map };
  }, [selectedFact, selectedAction, incident]);

  const relatedFactIds = useMemo(
    () => new Set(selectedAction ? relatedFactsForAction(selectedAction, incident.facts).map((f) => f.id) : []),
    [selectedAction, incident.facts],
  );
  const relatedActionIds = useMemo(
    () =>
      new Set(
        selectedFact
          ? incident.actions.filter((a) => relatedFactsForAction(a, incident.facts).includes(selectedFact)).map((a) => a.id)
          : [],
      ),
    [selectedFact, incident],
  );

  function traceFact(id: string) {
    const next = selectedFactId === id ? null : id;
    setSelectedActionId(null);
    setSelectedFactId(next);
    const f = incident.facts.find((x) => x.id === id);
    if (!next || !f) return setAnnounce("Trace cleared.");
    const n = evidenceForFact(f, incident.evidence).length;
    setAnnounce(
      n
        ? `Tracing ${factLabel(incident.facts.indexOf(f))}: ${n} linked evidence item highlighted. Status ${f.detailedStatus}.`
        : `${factLabel(incident.facts.indexOf(f))} has no recorded evidence link.`,
    );
  }
  function traceAction(id: string) {
    const next = selectedActionId === id ? null : id;
    setSelectedFactId(null);
    setSelectedActionId(next);
    setAnnounce(next ? "Tracing action: supporting evidence and likely facts highlighted." : "Trace cleared.");
  }
  const clearTrace = () => {
    setSelectedFactId(null);
    setSelectedActionId(null);
    setAnnounce("Trace cleared.");
  };

  function scrollToId(id: string, which: "facts" | "actions") {
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      setFlash(which);
      window.setTimeout(() => setFlash(null), 1500);
    });
  }
  function selectStage(stage: Stage) {
    if (stage === "evidence") return setTab("evidence");
    if (stage === "verified") return setTab("verification");
    if (stage === "facts") {
      setTab("results");
      return scrollToId("oi-facts", "facts");
    }
    if (tab !== "results" && tab !== "actions") setTab("results");
    scrollToId("oi-action-panel", "actions");
  }

  async function runAction(action: IncidentAction) {
    setBusyId(action.id);
    try {
      await onApproveAction(incident.id, action.id);
      setAnnounce(`${action.title} marked prepared. Nothing was dispatched; share it manually.`);
    } finally {
      setBusyId(null);
    }
  }
  function onPrimary(action: IncidentAction) {
    if (action.sensitive) setApproving(action);
    else void runAction(action);
  }

  function saveFact(factId: string, next: string, original: string) {
    if (!originals.current.has(factId)) originals.current.set(factId, original);
    onUpdateFact(incident.id, factId, next);
    force((n) => n + 1);
    setAnnounce("Fact updated. Your edit is a user report and still needs review.");
  }

  const visibleFacts = showAllFacts ? incident.facts : incident.facts.slice(0, 3);

  /* ---- sections ---- */
  const evidencePanel = (layout: "column" | "grid") => (
    <EvidenceExplorer
      lang={lang}
      evidence={incident.evidence}
      isDemo={incident.isDemo}
      notes={notes}
      highlightedIds={highlightedEvidence}
      layout={layout}
      onPreview={setPreviewEvidence}
      onAddEvidence={onBack}
    />
  );

  const factsSection = (
    <section id="oi-facts" aria-labelledby="oi-facts-title" className={`oi-card p-4 space-y-2.5 ${flash === "facts" ? "oi-flash" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="oi-facts-title" className="oi-heading text-base font-bold inline-flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-teal" aria-hidden="true" /> {c.facts}
          <span className="oi-mono rounded-full bg-[var(--lb-bg)] border border-[var(--lb-border)] px-2 py-0.5 text-[11px]">{incident.facts.length}</span>
        </h2>
        <span className="text-xs text-[var(--lb-muted)]">{lang === "hi" ? "स्रोत-ट्रैक्ड" : "Source-tracked"}</span>
      </div>
      {incident.facts.length === 0 ? (
        <p className="text-sm text-[var(--lb-muted)]">{lang === "hi" ? "अभी कोई संरचित तथ्य नहीं निकाले गए।" : "No structured facts extracted yet."}</p>
      ) : (
        <>
          <ul className="space-y-2">
            {visibleFacts.map((f) => (
              <ExtractedFactCard
                key={f.id}
                lang={lang}
                fact={f}
                index={incident.facts.indexOf(f)}
                evidenceLabels={evidenceForFact(f, incident.evidence).map((e) => evidenceLabel(incident.evidence.indexOf(e)))}
                selected={selectedFactId === f.id}
                related={relatedFactIds.has(f.id)}
                original={originals.current.get(f.id)}
                onTrace={() => traceFact(f.id)}
                onSave={(next, original) => saveFact(f.id, next, original)}
              />
            ))}
          </ul>
          {incident.facts.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllFacts((v) => !v)}
              className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] min-h-[40px] text-xs font-semibold text-teal hover:border-teal"
            >
              {showAllFacts ? c.showFewer : c.showAllFacts.replace("{n}", String(incident.facts.length))}
            </button>
          )}
        </>
      )}
    </section>
  );

  const guidancePanel = (
    <SafetyGuidancePanel lang={lang} steps={guidance} priority={assessment.effective} source={guidanceFromEngine ? "engine" : "stored"} />
  );

  const centerColumn = (
    <div className="space-y-3 min-w-0">
      {guidancePanel}
      <AIAnalyzedSummary lang={lang} incident={incident} originalText={text} />
      {factsSection}
      <StructuredIntelligenceGrid lang={lang} incident={incident} assessment={assessment} peopleTotal={signals.people.total} />
      <FollowUpQuestionsPanel incidentId={incident.id} hasMissing={incident.missingInformation.length > 0} />
    </div>
  );

  const actionPanel = (
    <ResponseActionPanel
      lang={lang}
      incident={incident}
      selectedActionId={selectedActionId}
      relatedActionIds={relatedActionIds}
      busyId={busyId}
      onSelect={traceAction}
      onPrimary={onPrimary}
      className={flash === "actions" ? "oi-flash" : ""}
    />
  );

  /* A keyboard and screen-reader alternative to the highlight interaction. */
  const matrix = (
    <section aria-labelledby="oi-matrix-title" className="oi-card overflow-hidden">
      <div className="bg-[#081C2C] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="oi-matrix-title" className="oi-heading text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2DD4BF]" aria-hidden="true" />
            <span>{lang === "hi" ? "तथ्य ↔ साक्ष्य मैट्रिक्स" : "Fact ↔ Evidence Traceability Matrix"}</span>
          </h2>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            {lang === "hi"
              ? "हाइलाइट का कीबोर्ड-अनुकूल विकल्प। केवल विश्लेषण द्वारा दर्ज स्रोत संदर्भ दिखाए जाते हैं।"
              : "A keyboard-friendly alternative to the highlights. Click any row to trace supporting evidence."}
          </p>
        </div>
        <span className="oi-mono rounded-full border border-[#1B4965] bg-[#0D2B3E] px-2.5 py-0.5 text-[11px] font-semibold text-[#2DD4BF]">
          {incident.facts.length} facts × {incident.evidence.length} sources
        </span>
      </div>

      <div className="p-4 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[var(--lb-border)] text-left text-[11px] uppercase tracking-wider text-[var(--lb-muted)]">
              <th scope="col" className="py-2.5 pr-4 font-semibold">Extracted Fact</th>
              {incident.evidence.map((e, i) => (
                <th key={e.id} scope="col" className="py-2.5 px-2 text-center" title={e.title}>
                  <span className="oi-mono inline-block rounded-md bg-[#E0F7FA] dark:bg-[#0D2B3E] text-teal px-2 py-0.5 text-[11px] font-bold">
                    {evidenceLabel(i)}
                  </span>
                </th>
              ))}
              <th scope="col" className="py-2.5 pl-4 font-semibold">Source Reference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--lb-border)]">
            {incident.facts.map((f, fi) => {
              const linked = new Set(evidenceForFact(f, incident.evidence).map((e) => e.id));
              const isSelected = selectedFactId === f.id;
              return (
                <tr
                  key={f.id}
                  onClick={() => traceFact(f.id)}
                  className={`align-top cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-[#E0F7FA]/60 dark:bg-[#0D2B3E]/60"
                      : "hover:bg-[var(--lb-bg)]"
                  }`}
                >
                  <th scope="row" className="py-3 pr-4 text-left font-medium text-xs sm:text-sm">
                    <span className="oi-mono inline-block rounded bg-[var(--lb-bg)] border border-[var(--lb-border)] px-1.5 py-0.5 text-teal text-[11px] font-bold mr-2">
                      {factLabel(fi)}
                    </span>
                    <span>{f.fact}</span>
                  </th>
                  {incident.evidence.map((e) => (
                    <td key={e.id} className="py-3 px-2 text-center">
                      {linked.has(e.id) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-900 px-2 py-0.5 text-[11px] font-semibold text-verified">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Linked</span>
                        </span>
                      ) : (
                        <span aria-label="no recorded link" className="text-[var(--lb-muted)] text-xs">—</span>
                      )}
                    </td>
                  ))}
                  <td className="py-3 pl-4 oi-mono text-xs text-[var(--lb-muted)]">{f.source}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );

  const verificationWorkspace = (
    <div className="grid lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-5 space-y-4">
        <VerificationSummary lang={lang} incident={incident} onOpen={onOpenVerification} />
        {incident.contradictions.length > 0 && (
          <section className="oi-card p-5 space-y-2" aria-labelledby="oi-conf-title">
            <h2 id="oi-conf-title" className="oi-heading text-base font-bold">{lang === "hi" ? "विरोधाभास" : "Contradictions"}</h2>
            {incident.contradictions.map((x) => (
              <p key={x.id} className="text-sm rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-900 p-3">
                <strong>{x.key}</strong>: “{x.claimA.value}” ({x.claimA.source}) vs “{x.claimB.value}” ({x.claimB.source})
              </p>
            ))}
          </section>
        )}
      </div>
      <section className="lg:col-span-7 oi-card p-5 space-y-3 overflow-x-auto" aria-labelledby="oi-vtable-title">
        <h2 id="oi-vtable-title" className="oi-heading text-base font-bold">
          {lang === "hi" ? "तथ्य और सत्यापन स्थिति" : "Facts and verification status"}
        </h2>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-xs text-[var(--lb-muted)]">
              <th scope="col" className="py-2 pr-3">Fact</th>
              <th scope="col" className="py-2 px-2">Status</th>
              <th scope="col" className="py-2 pl-2">Authority</th>
            </tr>
          </thead>
          <tbody>
            {incident.facts.map((f, i) => (
              <tr key={f.id} className="border-t border-[var(--lb-border)] align-top">
                <th scope="row" className="py-2 pr-3 text-left font-medium">
                  <span className="oi-mono text-teal text-xs mr-1.5">{factLabel(i)}</span>{f.fact}
                </th>
                <td className="py-2 px-2"><VerificationBadge status={f.detailedStatus} /></td>
                <td className="py-2 pl-2 text-xs">{f.authority}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" onClick={onOpenVerification} className="inline-flex items-center gap-2 rounded-xl border border-[var(--lb-border)] px-4 min-h-[48px] text-sm font-semibold hover:border-teal">
          <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" /> {c.openVerification}
        </button>
      </section>
    </div>
  );

  const tabDefs: { id: Tab; label: string; icon: typeof Layers; count?: string }[] = [
    { id: "results", label: c.results, icon: Layers },
    { id: "evidence", label: c.evidenceTab, icon: FileText, count: String(incident.evidence.length) },
    { id: "actions", label: c.actionsTab, icon: Zap, count: String(visibleActions.length) },
    { id: "timeline", label: c.timelineTab, icon: Clock, count: String(timeline.length) },
    { id: "verification", label: c.verificationTab, icon: ShieldCheck, count: `${counts.verified}/${counts.total}` },
  ];

  function onTabKey(e: React.KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length];
    if (next) {
      setTab(next);
      document.getElementById(`oi-tab-${next}`)?.focus();
    }
  }

  return (
    <div className="oi-page space-y-3 pb-20 lg:pb-4 text-[var(--lb-text)]">
      <div role="status" aria-live="polite" className="sr-only">{announce}</div>

      <IncidentCommandHeader
        lang={lang}
        incident={incident}
        title={title}
        assessment={assessment}
        needsConfirm={needsLocationConfirm}
        onBack={onBack}
        onShare={() => setReport("share")}
        onExport={() => setReport("export")}
        onOpenActions={() => selectStage("actions")}
        onConfirmLocation={() => setLocDialog(true)}
      />

      <CriticalSafetyBanner
        lang={lang}
        assessment={assessment}
        summaryLine={bannerLine(lang, new Set(assessment.engine.matchedRules), assessment.effective)}
      />

      <IntelligenceFlowGraph
        lang={lang}
        evidenceCount={incident.evidence.length}
        factCount={counts.total}
        verifiedCount={counts.verified}
        actionCount={visibleActions.length}
        pendingApproval={pending}
        traceActive={Boolean(selectedFactId || selectedActionId)}
        onSelect={selectStage}
        onClearTrace={clearTrace}
      />

      <IncidentContextMetrics lang={lang} metrics={metrics} />

      {otherWarnings.length > 0 && (
        <ul className="rounded-2xl border border-amber-200 bg-amber-50/80 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3 text-xs space-y-1" aria-label="Notices">
          {otherWarnings.map((w) => (
            <li key={w} className="font-medium text-amber-900 dark:text-amber-200">{w}</li>
          ))}
        </ul>
      )}

      {/* Workspace navigation */}
      <div className="oi-tabs overflow-x-auto border-b border-[var(--lb-border)]">
        <div role="tablist" aria-label="Incident workspace" className="flex min-w-max gap-1">
          {tabDefs.map((t, i) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                id={`oi-tab-${t.id}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls={`oi-panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={`relative inline-flex items-center gap-2 px-4 min-h-[48px] text-sm font-semibold whitespace-nowrap ${
                  active ? "text-teal" : "text-[var(--lb-muted)] hover:text-[var(--lb-text)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {t.label}
                {t.count && (
                  <span className="oi-mono rounded-full bg-[var(--lb-bg)] border border-[var(--lb-border)] px-1.5 text-[10px]">{t.count}</span>
                )}
                {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-teal" />}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" id={`oi-panel-${tab}`} aria-labelledby={`oi-tab-${tab}`} tabIndex={-1}>
        {tab === "results" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              className="xl:hidden inline-flex items-center gap-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-card)] px-4 min-h-[48px] text-sm font-semibold hover:border-teal"
            >
              <PanelLeftOpen className="h-4 w-4 text-teal" aria-hidden="true" /> {c.originalEvidence} ({incident.evidence.length})
            </button>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
              <div className="hidden xl:block xl:col-span-3">{evidencePanel("column")}</div>
              <div className="lg:col-span-7 xl:col-span-5">{centerColumn}</div>
              <div className="lg:col-span-5 xl:col-span-4 space-y-3 xl:sticky xl:top-4">
                {actionPanel}
                <VerificationSummary lang={lang} incident={incident} onOpen={onOpenVerification} />
              </div>
            </div>
          </div>
        )}
        {tab === "evidence" && (
          <div className="space-y-4">
            {evidencePanel("grid")}
            {incident.facts.length > 0 && matrix}
          </div>
        )}
        {tab === "actions" && (
          <div className="grid lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7">{actionPanel}</div>
            <div className="lg:col-span-5 space-y-4">
              {guidancePanel}
              <VerificationSummary lang={lang} incident={incident} onOpen={onOpenVerification} />
            </div>
          </div>
        )}
        {tab === "timeline" && <IncidentTimeline lang={lang} items={timeline} />}
        {tab === "verification" && verificationWorkspace}
      </div>

      {/* Mobile quick bar: emergency assistance and actions stay one tap away */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-2 gap-2 p-2 border-t border-[var(--lb-border)] bg-[var(--lb-card)]/95 backdrop-blur">
        <EmergencyAssistanceControl c={c} className="!px-3" />
        <button
          type="button"
          onClick={() => selectStage("actions")}
          className="inline-flex items-center justify-center gap-2 rounded-xl oi-grad-primary text-white min-h-[48px] text-sm font-bold"
        >
          <Zap className="h-4 w-4" aria-hidden="true" /> {lang === "hi" ? "कार्रवाइयाँ" : "Actions"}
        </button>
      </div>

      {drawer && (
        <EvidenceDrawer title={c.originalEvidence} onClose={() => setDrawer(false)}>
          {evidencePanel("column")}
        </EvidenceDrawer>
      )}

      {previewEvidence && (
        <EvidenceModal evidence={previewEvidence} index={incident.evidence.indexOf(previewEvidence)} onClose={() => setPreviewEvidence(null)} />
      )}

      {approving && (
        <ActionApprovalModal
          lang={lang}
          action={approving}
          index={visibleActions.indexOf(approving)}
          incident={incident}
          signals={signals}
          onClose={() => setApproving(null)}
          onApprove={async () => {
            const a = approving;
            setApproving(null);
            await runAction(a);
          }}
        />
      )}

      {report && (
        <IncidentReportPreview
          lang={lang}
          incident={incident}
          assessment={assessment}
          signals={signals}
          title={title}
          mode={report}
          onClose={() => setReport(null)}
          onDone={(m) => setAnnounce(m)}
        />
      )}

      {locDialog && (
        <LocationDialog
          lang={lang}
          initial={incident.location}
          onClose={() => setLocDialog(false)}
          onConfirm={async (value) => {
            setLocDialog(false);
            setLocConfirmed(true);
            await onConfirmLocation?.(incident.id, value);
            setAnnounce(`Incident location confirmed as ${value}.`);
          }}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- small dialogs */

function EvidenceDrawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="fixed inset-0 z-[60] flex bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="h-full w-full max-w-md bg-[var(--lb-bg)] overflow-y-auto p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} className="ml-auto flex items-center gap-1.5 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-card)] px-3 min-h-[44px] text-sm font-semibold">
          <X className="h-4 w-4" aria-hidden="true" /> Close
        </button>
        {children}
      </div>
    </div>
  );
}

function EvidenceModal({ evidence, index, onClose }: { evidence: EvidenceItem; index: number; onClose: () => void }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="oi-ev-title" className="oi-card w-full max-w-lg p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="oi-mono text-[11px] font-semibold text-teal">{evidenceLabel(index)}</p>
            <h2 id="oi-ev-title" className="oi-heading text-lg font-bold">{evidence.title}</h2>
            <p className="text-xs text-[var(--lb-muted)]">Source: {evidence.sourceLabel}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-11 w-11 rounded-full flex items-center justify-center hover:bg-[var(--lb-bg)]">
            <X className="h-5 w-5" />
          </button>
        </div>
        {evidence.previewUrl && <img src={evidence.previewUrl} alt={evidence.title} className="w-full max-h-72 object-contain rounded-xl" />}
        <blockquote className="border-l-4 border-teal/60 bg-[var(--lb-bg)] rounded-r-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
          {evidence.content ?? evidence.transcript ?? "Binary attachment — metadata only."}
        </blockquote>
      </div>
    </div>
  );
}

function LocationDialog({ lang, initial, onClose, onConfirm }: { lang: Lang; initial: string; onClose: () => void; onConfirm: (v: string) => void }) {
  const c = COPY[lang];
  const ref = useDialog<HTMLDivElement>(onClose);
  const [value, setValue] = useState(initial);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-midnight/70 backdrop-blur-sm" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="oi-loc-title" className="oi-card w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-xl bg-ice text-teal dark:bg-teal-950/50 flex items-center justify-center">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="oi-loc-title" className="oi-heading text-lg font-bold">{c.confirmLocation}</h2>
        </div>
        <p className="text-sm text-[var(--lb-muted)]">{c.notYourLocation}</p>
        <label className="block text-sm font-semibold" htmlFor="oi-loc-input">{c.reportedLocation}</label>
        <input
          id="oi-loc-input"
          data-autofocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 min-h-[48px] text-sm"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[var(--lb-border)] px-5 min-h-[48px] text-sm font-semibold">
            {lang === "hi" ? "रद्द करें" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={!value.trim()}
            onClick={() => onConfirm(value.trim())}
            className="rounded-xl oi-grad-primary text-white px-5 min-h-[48px] text-sm font-bold disabled:opacity-50"
          >
            {lang === "hi" ? "पुष्टि करें" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
