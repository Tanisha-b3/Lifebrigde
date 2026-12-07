import { useState } from "react";
import { Lock, Shield, Trash2 } from "lucide-react";
import type { ThemeMode } from "../types/incident";

interface SettingsAndHealthViewProps {
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  fontScale: number;
  onFontScaleChange: (s: number) => void;
  reducedMotion: boolean;
  onReducedMotionChange: (v: boolean) => void;
  onClearSessionIncidents: () => void;
}

export function SettingsAndHealthView({
  theme,
  onThemeChange,
  fontScale,
  onFontScaleChange,
  reducedMotion,
  onReducedMotionChange,
  onClearSessionIncidents,
}: SettingsAndHealthViewProps) {
  const [retentionDays, setRetentionDays] = useState("7");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">Settings, Privacy &amp; System Health</h1>
        <p className="text-xs text-[var(--lb-muted)]">
          Accessibility preferences, data privacy controls, and verified automated test suite status.
        </p>
      </div>

      {/* Security, Privacy & Accessibility */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="lb-card p-5 space-y-4 shadow-subtle">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Lock className="h-4 w-4 text-brand" />
            <span>Security &amp; Privacy Controls</span>
          </h2>
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-[var(--lb-bg)] border border-[var(--lb-border)] p-3">
              <div className="font-semibold">Gemini API Key Isolation</div>
              <p className="text-[var(--lb-muted)] mt-0.5">
                All Gemini requests execute server-side via Express. No API keys are exposed in frontend bundles.
              </p>
            </div>
            <div className="flex items-center justify-between">
              <span>Data retention preference</span>
              <select
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
                className="rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] px-2.5 py-1.5"
              >
                <option value="1">24 hours (ephemeral)</option>
                <option value="7">7 days</option>
                <option value="30">30 days</option>
              </select>
            </div>
            <button
              type="button"
              onClick={onClearSessionIncidents}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 text-critical px-3.5 py-2 font-semibold hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Session Incidents</span>
            </button>
          </div>
        </section>

        <section className="lb-card p-5 space-y-4 shadow-subtle">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Shield className="h-4 w-4 text-teal" />
            <span>Accessibility Preferences (WCAG 2.2 AA)</span>
          </h2>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span>Display Mode</span>
              <div className="flex gap-1.5">
                {(["light", "dark", "high-contrast"] as ThemeMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onThemeChange(m)}
                    className={`rounded-lg px-2.5 py-1 border capitalize ${
                      theme === m ? "border-brand bg-teal-50 text-brand font-semibold" : "border-[var(--lb-border)]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span>Font Scale ({Math.round(fontScale * 100)}%)</span>
              <input
                type="range"
                min={0.9}
                max={1.3}
                step={0.05}
                value={fontScale}
                onChange={(e) => onFontScaleChange(Number(e.target.value))}
              />
            </div>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Reduce motion &amp; animations</span>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => onReducedMotionChange(e.target.checked)}
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}
