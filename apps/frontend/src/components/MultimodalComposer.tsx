import { useRef, useState } from "react";
import { assessRisk, immediateGuidance } from "@lifebridge/shared";
import { SCENARIO_CHIPS } from "../data/demoData";
import { T, type Lang } from "../i18n";
import { useSpeech } from "../useSpeech";
import {
  ContextEnrichmentToolbar,
  EvidenceDropzone,
  IncidentActionFooter,
  IncidentComposer,
  IncidentTypeSelector,
  LocationInput,
  PrivacyConsentPanel,
  ScenarioTile,
  type ComposerAttachment,
  type ComposerSubmitPayload,
} from "./incident-workspace/CaptureInputs";
import {
  AnalysisPipeline,
  IntelligenceCore,
  LiveTriagePanel,
  type PipelineStageStatus,
} from "./incident-workspace/IntelligenceSidebar";
import { IncidentWorkflowStepper, IncidentWorkspaceHero } from "./incident-workspace/WorkspaceHeader";

export type { ComposerAttachment, ComposerSubmitPayload };

interface MultimodalComposerProps {
  lang: Lang;
  defaultLocation: string;
  busy: boolean;
  onSubmit: (payload: ComposerSubmitPayload) => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = /^(image\/(jpeg|png|webp|gif)|application\/pdf|audio\/)/i;

export function MultimodalComposer({ lang, defaultLocation, busy, onSubmit }: MultimodalComposerProps) {
  const t = T[lang];
  const [text, setText] = useState("");
  const [location, setLocation] = useState(defaultLocation);
  const [domain, setDomain] = useState<"medical" | "disaster" | undefined>(undefined);
  const [categoryHint, setCategoryHint] = useState<ComposerSubmitPayload["categoryHint"]>("medical");
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [weatherNote, setWeatherNote] = useState("");
  const [trafficNote, setTrafficNote] = useState("");
  const [newsUrl, setNewsUrl] = useState("");
  const [activeExtra, setActiveExtra] = useState<"weather" | "traffic" | "news" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const speech = useSpeech(lang, (spoken) => {
    setText((prev) => (prev ? `${prev} ${spoken}` : spoken));
  });

  const localTriage = text.trim() ? assessRisk({ text }) : null;
  const localGuidance = localTriage ? immediateGuidance(localTriage.priority, lang, { matchedRules: localTriage.matchedRules }) : [];

  function readFiles(fileList: FileList | null) {
    if (!fileList) return;
    setFileError(null);
    const remaining = 3 - attachments.length;
    if (remaining <= 0) {
      setFileError("Maximum of 3 supporting files reached.");
      return;
    }

    Array.from(fileList)
      .slice(0, remaining)
      .forEach((file) => {
        if (file.size > MAX_FILE_BYTES) {
          setFileError(`${file.name} exceeds the 10 MB file limit.`);
          return;
        }
        if (file.type && !ALLOWED_MIME.test(file.type) && !/\.(pdf|png|jpe?g|webp|mp3|wav|m4a)$/i.test(file.name)) {
          setFileError(`${file.name} is not a supported image, PDF, or audio file.`);
          return;
        }

        const reader = new FileReader();
        const id = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        reader.onload = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          const base64 = (result.includes(",") ? result.split(",")[1] : result) ?? "";
          const isImage = file.type.startsWith("image/");
          setAttachments((prev) => [
            ...prev.slice(0, 2),
            {
              id,
              name: file.name,
              mimeType: file.type || "application/octet-stream",
              sizeBytes: file.size,
              dataBase64: base64,
              previewUrl: isImage ? result : undefined,
              kind: isImage ? "image" : "document",
              progress: 100,
            },
          ]);
        };
        reader.readAsDataURL(file);
      });
  }

  function applyScenario(chipId: string) {
    const chip = SCENARIO_CHIPS.find((c) => c.id === chipId);
    if (!chip) return;
    setSelectedScenario(chipId);
    setText(chip.text);
    setLocation(chip.location);
    setDomain(chip.domain);
    setCategoryHint(chip.category);
    setWeatherNote(chip.weatherNote ?? "");
    setTrafficNote(chip.trafficNote ?? "");
    setNewsUrl("");
    setActiveExtra(null);
    setError(null);
  }

  function clearAll() {
    setSelectedScenario(null);
    setDomain(undefined);
    setCategoryHint(undefined);
    setText("");
    setLocation(defaultLocation);
    setAttachments([]);
    setFileError(null);
    setWeatherNote("");
    setTrafficNote("");
    setNewsUrl("");
    setActiveExtra(null);
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!text.trim()) {
      setError(lang === "hi" ? "कृपया स्थिति का विवरण दर्ज करें।" : "Please describe the situation or choose a quick scenario.");
      return;
    }
    if (!consent) {
      setError(lang === "hi" ? "आगे बढ़ने के लिए सहमति आवश्यक है।" : "Please confirm consent before processing sensitive emergency information.");
      return;
    }
    onSubmit({
      text: text.trim(),
      location: location.trim(),
      domain,
      categoryHint,
      attachments,
      weatherNote: weatherNote.trim() || undefined,
      trafficNote: trafficNote.trim() || undefined,
      newsUrl: newsUrl.trim() || undefined,
    });
    // Start the next incident clean: nothing from this one carries over.
    clearAll();
    setConsent(false);
  }

  const canSubmit = Boolean(text.trim()) && consent;
  const disabledReason = !text.trim()
    ? "Describe the situation or choose a quick-start scenario to enable analysis."
    : !consent
      ? "Confirm privacy & consent above before submitting to Gemini."
      : undefined;

  const waitingStages: PipelineStageStatus[] = ["waiting", "waiting", "waiting", "waiting", "waiting", "waiting"];

  return (
    <section aria-label="New Incident Intelligence Workspace" className="space-y-5">
      <IncidentWorkspaceHero />
      <IncidentWorkflowStepper currentStep={1} />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols): Human Intent & Incident Capture */}
        <form onSubmit={handleSubmit} className="xl:col-span-7 lb-card p-5 sm:p-6 space-y-5 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--lb-border)] pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold">Incident details</h2>
              <p className="text-xs text-[var(--lb-muted)]">Tell us what&apos;s happening in your own words.</p>
            </div>
            <span className="rounded-full border border-[#BAE6FD] bg-[#E0F7FA]/70 dark:border-[#1B4965] dark:bg-[#0D2B3E] px-2.5 py-0.5 font-mono text-[10px] font-bold text-brand">
              STEP 01 / 04
            </span>
          </div>

          {/* 6. Quick-Start Scenarios */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--lb-text)]">Quick-start scenarios</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SCENARIO_CHIPS.slice(0, 3).map((chip) => (
                <ScenarioTile
                  key={chip.id}
                  id={chip.id}
                  label={lang === "hi" ? chip.labelHi : chip.label}
                  selected={selectedScenario === chip.id}
                  onSelect={() => applyScenario(chip.id)}
                />
              ))}
            </div>
          </div>

          {/* 7. Intelligent Multimodal Composer */}
          <IncidentComposer
            text={text}
            onChange={setText}
            listening={speech.listening}
            speechSupported={speech.supported}
            onStartSpeech={speech.start}
            onStopSpeech={speech.stop}
            onAttachClick={() => fileInputRef.current?.click()}
            onPhotoClick={() => photoInputRef.current?.click()}
            error={error}
          />

          {/* 8 & 9. Classification + Location Intelligence */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <IncidentTypeSelector
              value={categoryHint}
              suggested={localTriage?.priority === "urgent" ? "medical" : undefined}
              onChange={(cat, dom) => {
                setCategoryHint(cat);
                setDomain(dom);
              }}
            />
            <LocationInput value={location} onChange={setLocation} />
          </div>

          {/* 10. Supporting Evidence Upload */}
          <EvidenceDropzone
            attachments={attachments}
            fileError={fileError}
            onFilesSelected={readFiles}
            onRemove={(id) => setAttachments((p) => p.filter((x) => x.id !== id))}
            onBrowseFiles={() => fileInputRef.current?.click()}
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,audio/*"
            multiple
            onChange={(e) => readFiles(e.target.files)}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => readFiles(e.target.files)}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => readFiles(e.target.files)}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />

          {/* 11. Contextual Enrichment */}
          <ContextEnrichmentToolbar
            activeExtra={activeExtra}
            onToggleExtra={(extra) => setActiveExtra((v) => (v === extra ? null : extra))}
            onCameraClick={() => cameraInputRef.current?.click()}
            weatherNote={weatherNote}
            onWeatherChange={setWeatherNote}
            trafficNote={trafficNote}
            onTrafficChange={setTrafficNote}
            newsUrl={newsUrl}
            onNewsChange={setNewsUrl}
          />

          {/* 15. Privacy & Consent */}
          <PrivacyConsentPanel
            checked={consent}
            onChange={setConsent}
            consentText={t.consentLabel}
          />

          {/* 16. Primary Action Area */}
          <IncidentActionFooter
            busy={busy}
            canSubmit={canSubmit}
            disabledReason={disabledReason}
            analyzingLabel={t.analyzing}
            hasDirtyData={Boolean(text.trim() || attachments.length > 0 || weatherNote || trafficNote || newsUrl)}
            onClearAll={clearAll}
          />
        </form>

        {/* RIGHT COLUMN (5 cols, sticky): AI Intelligence Engine + Pipeline + Live Triage */}
        <aside className="xl:col-span-5 xl:sticky xl:top-20 space-y-4">
          <IntelligenceCore
            active={busy}
            hasText={Boolean(text.trim())}
            hasVoice={speech.listening}
            hasImage={attachments.some((a) => a.kind === "image")}
            hasDoc={attachments.some((a) => a.kind === "document")}
            hasLocation={Boolean(location.trim())}
            hasContext={Boolean(weatherNote || trafficNote || newsUrl)}
          />

          <AnalysisPipeline stages={waitingStages} />

          <LiveTriagePanel
            hasInput={Boolean(text.trim())}
            priority={localTriage?.priority}
            reasons={localTriage?.matchedRules ?? []}
            guidance={localGuidance}
          />
        </aside>
      </div>
    </section>
  );
}
