import { useEffect, useRef, useState } from "react";
import { assessRisk, immediateGuidance } from "@lifebridge/shared";
import { Bot, Mic, MicOff, PhoneCall, Send, Sparkles, Volume2, X } from "lucide-react";
import type { Lang } from "../i18n";
import { chatApi, sendCopilotMessageApi } from "../services/api";
import { speak, useSpeech } from "../useSpeech";

interface Msg {
  id: number;
  role: "user" | "assistant";
  content: string;
  emergency?: boolean;
  citations?: { id: string; title: string; authority: string }[];
}

const COPY = {
  en: {
    open: "Open assistant",
    title: "LifeBridge Assistant",
    sub: "Gets you to the next step. It cannot diagnose or contact anyone.",
    placeholder: "Ask anything or describe what is happening…",
    send: "Send",
    thinking: "Thinking…",
    hello: "Hi, I can help you describe a situation, explain your plan or tell you what to do first. If someone is in danger, call 112 now.",
    chips: ["What should I do first?", "Explain my action plan", "Help me describe the situation"],
    error: "I couldn't reach the server. If this is an emergency, call 112.",
    call: "Call 112",
    listen: "Read aloud",
    close: "Close assistant",
  },
  hi: {
    open: "सहायक खोलें",
    title: "LifeBridge सहायक",
    sub: "अगला कदम बताता है। यह निदान नहीं करता और किसी से संपर्क नहीं करता।",
    placeholder: "कुछ भी पूछिए या बताइए क्या हो रहा है…",
    send: "भेजें",
    thinking: "सोच रहा है…",
    hello: "नमस्ते, मैं स्थिति बताने, योजना समझाने या पहले क्या करें यह बताने में मदद कर सकता हूँ। किसी की जान खतरे में हो तो अभी 112 पर कॉल करें।",
    chips: ["पहले क्या करूँ?", "मेरी कार्य योजना समझाइए", "स्थिति बताने में मदद करें"],
    error: "सर्वर तक नहीं पहुँच सका। आपातकाल हो तो 112 पर कॉल करें।",
    call: "112 पर कॉल करें",
    listen: "सुनें",
    close: "सहायक बंद करें",
  },
} as const;

export function AssistantWidget({ lang, incidentId }: { lang: Lang; incidentId?: string }) {
  const c = COPY[lang];
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const idRef = useRef(1);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const speech = useSpeech(lang, (t) => setInput((p) => (p ? `${p} ${t}` : t)));

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => () => abortRef.current?.abort(), []);

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    setInput("");
    const userMsg: Msg = { id: idRef.current++, role: "user", content: text };
    const history = [...msgs, userMsg];
    setMsgs(history);

    // Instant on-device safety message, before (and independent of) the server round trip.
    const local = assessRisk({ text });
    if (local.priority === "urgent") {
      setMsgs((m) => [
        ...m,
        { id: idRef.current++, role: "assistant", content: immediateGuidance("urgent", lang, { matchedRules: local.matchedRules }).join(" "), emergency: true },
      ]);
    }

    setBusy(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = incidentId
        ? await sendCopilotMessageApi(
            history.map((m) => ({ role: m.role, content: m.content })),
            lang,
            incidentId,
            controller.signal,
          ).catch(() =>
            chatApi(
              history.map((m) => ({ role: m.role, content: m.content })),
              lang,
              incidentId,
              controller.signal,
            ),
          )
        : await chatApi(
            history.map((m) => ({ role: m.role, content: m.content })),
            lang,
            incidentId,
            controller.signal,
          );
      setMsgs((m) => {
        // The server reply already starts with the emergency guidance; drop the local duplicate.
        const base = res.emergency && m[m.length - 1]?.emergency ? m.slice(0, -1) : m;
        const citations = "citations" in res && Array.isArray(res.citations) ? res.citations : undefined;
        return [...base, { id: idRef.current++, role: "assistant", content: res.reply, emergency: res.emergency, citations }];
      });
    } catch {
      if (controller.signal.aborted) return;
      setMsgs((m) => (m[m.length - 1]?.emergency ? m : [...m, { id: idRef.current++, role: "assistant", content: c.error }]));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={c.open}
          className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-card hover:bg-brand-dark"
        >
          <Bot className="h-7 w-7" aria-hidden="true" />
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label={c.title}
          className="fixed bottom-5 right-5 z-40 flex h-[min(560px,calc(100vh-2.5rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-[var(--lb-border)] bg-[var(--lb-card)] shadow-card"
        >
          <header className="flex items-start justify-between gap-2 bg-[#081C2C] px-4 py-3 text-white border-b border-[#13354D]">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-[#2DD4BF]" aria-hidden="true" />
                <span>{incidentId ? "LifeBridge Copilot" : c.title}</span>
                {incidentId && (
                  <span className="rounded-full bg-[#2DD4BF]/15 border border-[#2DD4BF]/35 px-2 py-0.5 font-mono text-[10px] text-[#2DD4BF]">
                    {incidentId}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-[#94A3B8]">{c.sub}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={c.close} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15">
              <X className="h-5 w-5" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite" aria-relevant="additions">
            <div className="max-w-[90%] rounded-2xl rounded-bl-md bg-[var(--lb-bg)] px-3 py-2 text-sm">{c.hello}</div>
            {msgs.map((m) => (
              <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex flex-col items-start gap-1"}>
                <div
                  className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                    m.role === "user"
                      ? "rounded-br-md bg-brand text-white"
                      : m.emergency
                        ? "rounded-bl-md border border-red-200 bg-red-50 text-[#7f1d1d] dark:bg-red-950/40 dark:text-red-100"
                        : "rounded-bl-md bg-[var(--lb-bg)]"
                  }`}
                >
                  {m.content}
                </div>
                {m.role === "assistant" && (
                  <div className="flex items-center gap-2">
                    {m.emergency && (
                      <a href="tel:112" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-critical px-3 text-xs font-bold text-white">
                        <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" /> {c.call}
                      </a>
                    )}
                    <button type="button" onClick={() => speak([m.content], lang)} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs text-[var(--lb-muted)] hover:bg-[var(--lb-bg)]">
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> {c.listen}
                    </button>
                    {m.role === "assistant" && m.citations && m.citations.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-[var(--lb-border)] text-[10px] text-[var(--lb-muted)]">
                        Grounded: {m.citations.map((ct) => `${ct.authority} (${ct.id})`).join(" · ")}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="text-xs text-[var(--lb-muted)]" role="status">{c.thinking}</div>}
            <div ref={endRef} />
          </div>

          {msgs.length === 0 && (
            <div className="flex flex-wrap gap-1.5 px-3 pb-2">
              {c.chips.map((chip) => (
                <button key={chip} type="button" onClick={() => void send(chip)} className="min-h-[36px] rounded-full border border-[var(--lb-border)] px-3 text-xs hover:bg-[var(--lb-bg)]">
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex items-center gap-2 border-t border-[var(--lb-border)] p-2.5"
          >
            <label htmlFor="assistant-input" className="sr-only">{c.placeholder}</label>
            <input
              id="assistant-input"
              ref={inputRef}
              value={input}
              maxLength={2000}
              onChange={(e) => setInput(e.target.value)}
              placeholder={c.placeholder}
              className="min-w-0 flex-1 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2.5 text-sm"
            />
            {speech.supported && (
              <button
                type="button"
                onClick={speech.listening ? speech.stop : speech.start}
                aria-label={speech.listening ? "Stop voice input" : "Start voice input"}
                aria-pressed={speech.listening}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${speech.listening ? "bg-critical text-white" : "bg-teal-50 text-brand dark:bg-teal-950"}`}
              >
                {speech.listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
            )}
            <button type="submit" disabled={busy || !input.trim()} aria-label={c.send} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white disabled:opacity-50">
              <Send className="h-5 w-5" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
