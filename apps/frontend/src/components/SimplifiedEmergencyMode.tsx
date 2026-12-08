import { useState } from "react";
import { assessRisk, immediateGuidance } from "@lifebridge/shared";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Keyboard,
  Mic,
  PhoneCall,
  ShieldCheck,
  Smartphone,
  Volume2,
  X,
} from "lucide-react";
import { T, type Lang } from "../i18n";
import { speak, useSpeech } from "../useSpeech";

interface SimplifiedEmergencyModeProps {
  lang: Lang;
  onExit: () => void;
  onQuickSubmit: (text: string, files: File[]) => void;
}

const HELPLINES = [
  { number: "112", en: "All emergencies", hi: "सभी आपातकाल" },
  { number: "108", en: "Ambulance", hi: "एम्बुलेंस" },
  { number: "100", en: "Police", hi: "पुलिस" },
  { number: "101", en: "Fire", hi: "फायर" },
];

/** tel: links only work on devices that can place calls (phones/tablets with a dialer). */
function canPlaceCalls(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function SimplifiedEmergencyMode({ lang, onExit, onQuickSubmit }: SimplifiedEmergencyModeProps) {
  const t = T[lang];
  const hi = lang === "hi";
  const [text, setText] = useState("");
  const [showType, setShowType] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [callPanel, setCallPanel] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const speech = useSpeech(lang, (spoken) => setText((prev) => (prev ? `${prev} ${spoken}` : spoken)));

  const localRisk = text.trim() ? assessRisk({ text }) : null;
  const guidance = localRisk ? immediateGuidance(localRisk.priority, lang, { matchedRules: localRisk.matchedRules }) : [];

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) {
      setFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
    }
  }

  // Phones: let the browser open the dialer. Desktops: it would silently do nothing, so show help instead.
  function handleCall(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!canPlaceCalls()) {
      e.preventDefault();
      setCallPanel(true);
    }
  }

  async function copyNumber(n: string) {
    try {
      await navigator.clipboard.writeText(n);
      setCopied(n);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* clipboard unavailable — the number is still visible on screen */
    }
  }

  const speakTile = {
    key: "speak",
    icon: Mic,
    tone: "bg-teal-50 text-brand dark:bg-teal-950/50",
    title: speech.listening ? t.listening : t.speak,
    desc: speech.supported
      ? hi ? "अंग्रेज़ी या हिंदी में बोलें" : "Tap to speak in English or Hindi"
      : hi ? "इस ब्राउज़र में वॉइस समर्थित नहीं" : "Voice not supported in this browser",
  };

  return (
    <div className="relative min-h-screen bg-[var(--lb-bg)] text-[var(--lb-text)] overflow-hidden">
      <div
        className="absolute -top-40 left-1/2 -translate-x-1/2 h-[26rem] w-[50rem] max-w-full rounded-full bg-gradient-to-r from-red-300/40 via-orange-200/30 to-amber-200/30 dark:from-red-700/20 dark:via-orange-700/10 dark:to-amber-700/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative max-w-3xl mx-auto p-4 sm:p-8 flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 shrink-0 rounded-2xl bg-gradient-to-br from-red-500 to-red-700 text-white flex items-center justify-center shadow-card">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="leading-tight">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{t.brand}</h1>
              <p className="text-sm text-[var(--lb-muted)]">{t.simplifiedMode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            aria-label={t.exitSimplified}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--lb-border)] bg-[var(--lb-card)] px-3.5 sm:px-4 py-2.5 text-sm font-semibold min-h-[44px] hover:border-brand"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">{t.exitSimplified}</span>
            <span className="sm:hidden">{hi ? "बाहर" : "Exit"}</span>
          </button>
        </div>

        {/* Primary SOS call */}
        <a
          href="tel:112"
          onClick={handleCall}
          className="group relative overflow-hidden flex items-center gap-4 rounded-3xl bg-gradient-to-br from-red-600 to-red-800 text-white p-5 sm:p-6 shadow-[0_20px_50px_-15px_rgba(220,38,38,0.7)] hover:from-red-500 hover:to-red-700 min-h-[88px]"
        >
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-white/30 animate-ping" aria-hidden="true" />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white text-red-700">
              <PhoneCall className="h-7 w-7" />
            </span>
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-xl sm:text-2xl font-extrabold leading-tight">
              {hi ? "अभी 112 पर कॉल करें" : "Call 112 now"}
            </span>
            <span className="block text-xs sm:text-sm text-red-100 mt-0.5">
              {hi ? "आपातकालीन सहायता · मुफ़्त · 24×7" : "Emergency assistance · Free · 24×7"}
            </span>
          </span>
          <ChevronRight className="h-6 w-6 shrink-0 transition-transform group-hover:translate-x-1" />
        </a>

        {/* Other helplines */}
        <div className="grid grid-cols-3 gap-3">
          {HELPLINES.slice(1).map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              onClick={(e) => {
                if (!canPlaceCalls()) {
                  e.preventDefault();
                  setCallPanel(true);
                }
              }}
              className="lb-card px-3 py-3 text-center hover:border-red-300 min-h-[64px] flex flex-col items-center justify-center"
            >
              <span className="text-xl font-extrabold text-critical tabular-nums">{h.number}</span>
              <span className="text-xs text-[var(--lb-muted)]">{hi ? h.hi : h.en}</span>
            </a>
          ))}
        </div>

        {/* Input tiles */}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--lb-muted)] mb-3">
            {hi ? "या हमें बताएं क्या हुआ" : "Or tell us what happened"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={speech.listening ? speech.stop : speech.start}
              disabled={!speech.supported}
              className={`lp-feature flex items-center gap-4 rounded-2xl border-2 p-5 text-left min-h-[88px] disabled:opacity-60 ${
                speech.listening
                  ? "border-critical bg-red-50 dark:bg-red-950/40"
                  : "border-[var(--lb-border)] bg-[var(--lb-card)]"
              }`}
            >
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${speakTile.tone}`}>
                <Mic className={`h-6 w-6 ${speech.listening ? "animate-pulse text-critical" : ""}`} />
              </div>
              <div>
                <div className="text-lg font-bold">{speakTile.title}</div>
                <div className="text-xs text-[var(--lb-muted)]">{speakTile.desc}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowType(true)}
              className="lp-feature flex items-center gap-4 rounded-2xl border-2 border-[var(--lb-border)] bg-[var(--lb-card)] p-5 text-left min-h-[88px]"
            >
              <div className="h-12 w-12 rounded-xl bg-teal-50 text-teal dark:bg-teal-950/40 flex items-center justify-center shrink-0">
                <Keyboard className="h-6 w-6" />
              </div>
              <div>
                <div className="text-lg font-bold">{hi ? "लिखें" : "Type"}</div>
                <div className="text-xs text-[var(--lb-muted)]">{hi ? "बताएं क्या हुआ" : "Describe what happened"}</div>
              </div>
            </button>

            <label className="lp-feature flex items-center gap-4 rounded-2xl border-2 border-[var(--lb-border)] bg-[var(--lb-card)] p-5 cursor-pointer min-h-[88px] focus-within:outline focus-within:outline-2 focus-within:outline-brand">
              <div className="h-12 w-12 rounded-xl bg-amber-50 text-warning dark:bg-amber-950/40 flex items-center justify-center shrink-0">
                <Camera className="h-6 w-6" />
              </div>
              <div>
                <div className="text-lg font-bold">{hi ? "फोटो अपलोड करें" : "Upload Photo"}</div>
                <div className="text-xs text-[var(--lb-muted)]">{hi ? "कैमरा या गैलरी" : "Camera or gallery image"}</div>
              </div>
              <input type="file" accept="image/*" capture="environment" onChange={handleFilePick} className="sr-only" />
            </label>

            <label className="lp-feature flex items-center gap-4 rounded-2xl border-2 border-[var(--lb-border)] bg-[var(--lb-card)] p-5 cursor-pointer min-h-[88px] focus-within:outline focus-within:outline-2 focus-within:outline-brand">
              <div className="h-12 w-12 rounded-xl bg-red-50 text-critical dark:bg-red-950/40 flex items-center justify-center shrink-0">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <div className="text-lg font-bold">{hi ? "मेडिकल रिपोर्ट" : "Upload Medical Report"}</div>
                <div className="text-xs text-[var(--lb-muted)]">{hi ? "PDF पर्चा या लैब रिपोर्ट" : "PDF prescription or lab report"}</div>
              </div>
              <input type="file" accept=".pdf,image/*" onChange={handleFilePick} className="sr-only" />
            </label>
          </div>
        </div>

        {(showType || text) && (
          <div className="lb-card p-5 space-y-3 lp-fade-up">
            <label htmlFor="simple-desc" className="block text-base font-semibold">
              {t.whatsHappening}
            </label>
            <textarea
              id="simple-desc"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.placeholder}
              className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-4 text-base"
            />
            {files.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 dark:bg-teal-950/50 text-brand px-3 py-1 text-xs font-semibold">
                    <FileText className="h-3 w-3" />
                    {f.name}
                  </span>
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={!text.trim()}
              onClick={() => onQuickSubmit(text, files)}
              className="w-full rounded-xl bg-brand text-white py-4 text-lg font-bold disabled:opacity-50 min-h-[52px] hover:bg-teal-700"
            >
              {t.analyzeCta}
            </button>
          </div>
        )}

        {guidance.length > 0 && (
          <div className="lb-card border-2 border-critical p-5 space-y-3 lp-fade-up" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-critical flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                {hi ? "तुरंत सुरक्षा कदम" : "Immediate Safety Steps"} ({localRisk?.priority.toUpperCase()})
              </h2>
              <button
                type="button"
                onClick={() => speak(guidance, lang)}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--lb-border)] px-4 py-2 text-sm font-semibold min-h-[44px] hover:border-brand"
              >
                <Volume2 className="h-4 w-4" />
                <span>{t.readAloud}</span>
              </button>
            </div>
            <ol className="space-y-2.5 text-base">
              {guidance.map((g, i) => (
                <li key={g} className="flex items-start gap-3">
                  <span className="h-6 w-6 shrink-0 rounded-full bg-red-50 dark:bg-red-950/40 text-critical text-xs font-bold flex items-center justify-center mt-0.5">
                    {i + 1}
                  </span>
                  <span>{g}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <p className="text-xs text-center text-[var(--lb-muted)] pb-4">
          {hi
            ? "यह सिस्टम निदान नहीं करता और स्वयं सेवाएँ नहीं भेजता। गंभीर स्थिति में तुरंत 112 पर कॉल करें।"
            : "This tool does not diagnose or dispatch services. In a serious emergency, call 112 immediately."}
        </p>
      </div>

      {/* Desktop call fallback */}
      {callPanel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="call-panel-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
          onClick={() => setCallPanel(false)}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white text-black p-6 space-y-5 shadow-card lp-fade-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-red-50 text-critical flex items-center justify-center">
                  <Smartphone className="h-6 w-6" />
                </div>
                <div>
                  <h2 id="call-panel-title" className="text-lg font-bold leading-tight">
                    {hi ? "अपने फ़ोन से कॉल करें" : "Call from your phone"}
                  </h2>
                  <p className="text-sm text-[var(--lb-muted)]">
                    {hi ? "इस डिवाइस पर कॉल सुविधा उपलब्ध नहीं है।" : "This device can't place phone calls."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={hi ? "बंद करें" : "Close"}
                onClick={() => setCallPanel(false)}
                className="h-9 w-9 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ul className="space-y-2">
              {HELPLINES.map((h) => (
                <li key={h.number} className="flex items-center justify-between gap-3 rounded-xl border border-slate-300 px-4 py-3">
                  <div>
                    <div className="text-2xl font-extrabold text-critical tabular-nums leading-none">{h.number}</div>
                    <div className="text-xs text-[var(--lb-muted)] mt-1">{hi ? h.hi : h.en}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyNumber(h.number)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-400 bg-slate-50 text-black px-3 py-1.5 text-xs font-semibold hover:border-brand min-h-[36px]"
                  >
                    {copied === h.number ? <Check className="h-3.5 w-3.5 text-verified" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === h.number ? (hi ? "कॉपी हुआ" : "Copied") : hi ? "कॉपी" : "Copy"}
                  </button>
                </li>
              ))}
            </ul>

            <p className="text-xs text-[var(--lb-muted)]">
              {hi
                ? "अपने मोबाइल से ये नंबर डायल करें, या किसी पास के व्यक्ति से मदद माँगें।"
                : "Dial one of these numbers from a mobile phone, or ask someone nearby to call for you."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
