import { HelpCircle, PhoneCall, Search, X } from "lucide-react";
import type { IncidentRecord, NavSection } from "../types/incident";

export function HelpSupportModal({
  onClose,
  onOpenSimplifiedMode,
  onNavigate,
}: {
  onClose: () => void;
  onOpenSimplifiedMode: () => void;
  onNavigate: (nav: NavSection) => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-support-title"
        className="w-full max-w-lg lb-card overflow-hidden shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#081C2C] text-white px-5 py-4 flex items-center justify-between border-b border-[#13354D]">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#2DD4BF]/20 text-[#2DD4BF] flex items-center justify-center">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="help-support-title" className="text-sm font-bold">Help &amp; Support</h2>
              <p className="text-[11px] text-[#94A3B8]">LifeBridge AI guidance, helplines &amp; shortcuts</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Help & Support"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="space-y-2">
            <div className="font-bold text-[var(--lb-text)]">Official Emergency Helplines (India)</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { num: "112", label: "All Emergencies" },
                { num: "108", label: "Ambulance" },
                { num: "101", label: "Fire" },
                { num: "100", label: "Police" },
                { num: "1078", label: "Disaster (NDMA)" },
              ].map((h) => (
                <a
                  key={h.num}
                  href={`tel:${h.num}`}
                  className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2 flex items-center justify-between hover:border-brand"
                >
                  <div>
                    <div className="font-mono font-extrabold text-sm text-critical">{h.num}</div>
                    <div className="text-[10px] text-[var(--lb-muted)]">{h.label}</div>
                  </div>
                  <PhoneCall className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#BAE6FD] dark:border-[#1B4965] bg-[#E0F7FA]/45 dark:bg-[#0D2B3E]/50 p-3 space-y-1">
            <div className="font-bold text-[var(--lb-text)]">How LifeBridge AI Works</div>
            <p className="text-[var(--lb-muted)] leading-relaxed">
              <strong>1. Capture</strong> voice, text, photos, or PDFs → <strong>2. Analyze</strong> with deterministic safety rules + Gemini → <strong>3. Verify</strong> source provenance → <strong>4. Act</strong> only with explicit human approval.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--lb-border)]">
            <div className="text-[11px] text-[var(--lb-muted)]">
              Shortcuts: <kbd className="rounded border border-[var(--lb-border)] px-1.5 py-0.5 font-mono text-[10px]">Ctrl+K</kbd> Search · <kbd className="rounded border border-[var(--lb-border)] px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd> Close
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSimplifiedMode();
                }}
                className="rounded-xl bg-critical px-3 py-1.5 font-semibold text-white hover:bg-red-700"
              >
                Emergency Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate("settings");
                }}
                className="rounded-xl border border-[var(--lb-border)] px-3 py-1.5 font-semibold hover:border-brand"
              >
                System Health
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GlobalSearchModal({
  query,
  onQueryChange,
  incidents,
  onSelectIncident,
  onClose,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  incidents: IncidentRecord[];
  onSelectIncident: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search incidents"
        className="w-full max-w-lg lb-card shadow-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--lb-border)]">
          <Search className="h-4 w-4 text-[var(--lb-muted)]" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search incidents by ID, title, or location…"
            aria-label="Search incidents by ID, title, or location"
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button type="button" onClick={onClose} aria-label="Close search">
            <X className="h-4 w-4 text-[var(--lb-muted)]" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {incidents.length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--lb-muted)]">No matching incidents.</div>
          ) : (
            incidents.map((inc) => (
              <button
                key={inc.id}
                type="button"
                onClick={() => {
                  onSelectIncident(inc.id);
                  onClose();
                }}
                className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{inc.title}</div>
                  <div className="text-[11px] text-[var(--lb-muted)]">
                    {inc.id} · {inc.location}
                  </div>
                </div>
                <span className="text-[11px] font-semibold uppercase text-brand">{inc.priority}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
