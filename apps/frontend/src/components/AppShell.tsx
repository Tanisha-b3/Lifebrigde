import { useEffect, useState, type ReactNode } from "react";
import { describePosition } from "../services/geocode";
import {
  Activity,
  BarChart3,
  Bell,
  Car,
  ChevronDown,
  Eye,
  FilePlus2,
  Flame,
  HeartPulse,
  HelpCircle,
  History,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import { T, type Lang } from "../i18n";
import type { IncidentRecord, NavSection, ThemeMode } from "../types/incident";

interface AppShellProps {
  activeNav: NavSection;
  onNavigate: (nav: NavSection) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  fontScale: number;
  onFontScaleChange: (s: number) => void;
  reducedMotion: boolean;
  onReducedMotionChange: (v: boolean) => void;
  online: boolean;
  location: string;
  locationConsent: boolean;
  onLocationChange: (loc: string, consent: boolean) => void;
  onOpenSimplifiedMode: () => void;
  incidents: IncidentRecord[];
  onSelectIncident: (id: string) => void;
  userName?: string | null;
  onOpenAuth?: () => void;
  children: ReactNode;
}

export function AppShell({
  activeNav,
  onNavigate,
  lang,
  onLangChange,
  theme,
  onThemeChange,
  fontScale,
  onFontScaleChange,
  reducedMotion,
  onReducedMotionChange,
  online,
  location,
  locationConsent,
  onLocationChange,
  onOpenSimplifiedMode,
  incidents,
  onSelectIncident,
  userName,
  onOpenAuth,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [a11yOpen, setA11yOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const t = T[lang];

  function detectGpsLocation() {
    setLocError(null);
    if (!("geolocation" in navigator)) {
      setLocError("Geolocation is not supported by this browser.");
      return;
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        onLocationChange(await describePosition(pos), true);
        setLocBusy(false);
      },
      (err) => {
        setLocBusy(false);
        setLocError(err.code === 1 ? "Location permission denied by browser." : "Unable to determine GPS position.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setA11yOpen(false);
        setLocOpen(false);
        setHelpOpen(false);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const navGroups: {
    heading: string;
    items: { id: NavSection | "accessibility-action" | "help-action"; label: string; icon: typeof LayoutDashboard }[];
  }[] = [
    {
      heading: "WORKSPACE",
      items: [
        { id: "overview", label: t.nav.overview, icon: LayoutDashboard },
        { id: "new-incident", label: t.nav.newIncident, icon: FilePlus2 },
        { id: "live-intelligence", label: t.nav.liveIntelligence, icon: Activity },
      ],
    },
    {
      heading: "INTELLIGENCE",
      items: [
        { id: "verification", label: t.nav.verification, icon: ShieldCheck },
        { id: "medical", label: t.nav.medical, icon: HeartPulse },
        { id: "disaster", label: t.nav.disaster, icon: Flame },
        { id: "road-safety", label: t.nav.roadSafety, icon: Car },
      ],
    },
    {
      heading: "OPERATIONS",
      items: [
        { id: "action-center", label: t.nav.actionCenter, icon: Zap },
        { id: "history", label: t.nav.history, icon: History },
        { id: "analytics", label: t.nav.analytics, icon: BarChart3 },
      ],
    },
    {
      heading: "PREFERENCES",
      items: [
        { id: "settings", label: t.nav.settings, icon: Settings },
        { id: "accessibility-action", label: "Accessibility", icon: Eye },
        { id: "help-action", label: "Help & Support", icon: HelpCircle },
      ],
    },
  ];

  const navItems = navGroups.flatMap((g) =>
    g.items.filter((i): i is { id: NavSection; label: string; icon: typeof LayoutDashboard } =>
      i.id !== "accessibility-action" && i.id !== "help-action",
    ),
  );
  const currentNavLabel = navItems.find((n) => n.id === activeNav)?.label ?? t.nav.overview;

  const filteredIncidents = incidents.filter(
    (inc) =>
      inc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inc.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inc.location.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--lb-bg)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Midnight Navy Ocean Intelligence Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-gradient-to-b from-[#081C2C] via-[#071826] to-[#05131F] text-[#F8FAFC] border-r border-[#13354D] transition-all duration-200 ${
          sidebarCollapsed ? "w-[74px]" : "w-[232px]"
        }`}
      >
        {/* Brand + Collapse Toggle */}
        <div className="px-3.5 h-16 flex items-center justify-between border-b border-[#13354D] gap-2">
          <button
            type="button"
            onClick={() => onNavigate("overview")}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] text-[#081C2C] flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(45,212,191,0.28)]">
              <HeartPulse className="h-5 w-5" aria-hidden="true" />
            </div>
            {!sidebarCollapsed && (
              <div className="leading-tight truncate">
                <div className="font-bold text-base tracking-tight text-white">{t.brand}</div>
                <div className="text-[10px] text-[#94A3B8] flex items-center gap-1">
                  <span>Powered by Gemini</span>
                  <Sparkles className="h-2.5 w-2.5 text-[#2DD4BF]" />
                </div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#2DD4BF] hover:bg-[#0D2B3E] shrink-0"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {/* Grouped Navigation Items */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2.5 text-[10px] font-bold tracking-wider uppercase text-[#64748B]">
                  {group.heading}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={sidebarCollapsed ? item.label : undefined}
                    onClick={() => {
                      if (item.id === "accessibility-action") {
                        setA11yOpen(true);
                      } else if (item.id === "help-action") {
                        setHelpOpen(true);
                      } else {
                        onNavigate(item.id);
                      }
                    }}
                    aria-current={active ? "page" : undefined}
                    className={`w-full flex items-center ${sidebarCollapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-xl py-2 text-[13px] font-medium transition-colors min-h-[36px] ${
                      active
                        ? "bg-[#2DD4BF]/15 text-[#E0F7FA] font-semibold border-l-2 border-[#2DD4BF]"
                        : "text-[#CBD5E1] hover:bg-[#0D2B3E]/60 hover:text-white"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#2DD4BF]" : ""}`} aria-hidden="true" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Tagline Card + Controls */}
        <div className="p-2.5 border-t border-[#13354D] space-y-2">
          {!sidebarCollapsed && (
            <div className="rounded-2xl bg-gradient-to-br from-[#0D2B3E] via-[#0A2235] to-[#05131F] border border-[#1B4965] p-3 text-center space-y-1.5">
              <svg aria-hidden="true" viewBox="0 0 180 24" className="w-full h-5" fill="none">
                <path
                  d="M0 12 H45 L54 12 L60 4 L67 20 L73 8 L78 12 H112 L120 12 L126 3 L133 21 L139 7 L144 12 H180"
                  stroke="#2DD4BF"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="lb-ecg-animate"
                />
              </svg>
              <p className="text-[11px] font-bold leading-snug text-[#E0F7FA]">
                From human intent to life-saving action.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenSimplifiedMode}
            title="Emergency Mode"
            className={`w-full flex items-center ${sidebarCollapsed ? "justify-center" : "justify-between"} rounded-xl px-2.5 py-2 text-xs font-semibold text-[#E0F7FA] hover:bg-[#0D2B3E]`}
          >
            <span className="flex items-center gap-2">
              <UserCheck className="h-3.5 w-3.5 text-[#2DD4BF]" />
              {!sidebarCollapsed && <span>Emergency Mode</span>}
            </span>
            {!sidebarCollapsed && (
              <span className="h-4 w-7 rounded-full bg-[#13354D] p-0.5 flex items-center">
                <span className="h-3 w-3 rounded-full bg-[#2DD4BF] shadow-sm" />
              </span>
            )}
          </button>

          {!sidebarCollapsed && (
            <div className="flex items-center justify-center gap-2 pt-1 text-xs border-t border-[#13354D]">
              <button
                type="button"
                onClick={() => onLangChange("en")}
                className={`px-2 py-1 rounded-md font-semibold ${lang === "en" ? "text-[#2DD4BF]" : "text-[#94A3B8]"}`}
              >
                English
              </button>
              <span className="text-[#1B4965]">|</span>
              <button
                type="button"
                onClick={() => onLangChange("hi")}
                className={`px-2 py-1 rounded-md font-semibold ${lang === "hi" ? "text-[#2DD4BF]" : "text-[#94A3B8]"}`}
              >
                हिन्दी
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] bg-[var(--lb-card)] h-full p-4 flex flex-col border-r border-[var(--lb-border)]">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--lb-border)]">
              <div className="flex items-center gap-2 font-bold">
                <HeartPulse className="h-5 w-5 text-brand" />
                <span>{t.brand}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium min-h-[44px] ${
                      active ? "bg-[#E0F7FA] text-[#0F766E] dark:bg-[#0D2B3E] dark:text-[#2DD4BF]" : "text-[var(--lb-muted)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-[var(--lb-border)] bg-[var(--lb-card)] px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-[var(--lb-border)] min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm font-bold truncate">
              <LayoutDashboard className="h-4 w-4 text-brand hidden sm:inline" />
              <span>{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Location Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLocOpen((v) => !v)}
                className="hidden sm:flex items-center gap-1.5 rounded-full border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-1.5 text-xs font-medium hover:border-brand/40 min-h-[36px]"
              >
                <MapPin className={`h-3.5 w-3.5 ${locationConsent ? "text-brand" : "text-[var(--lb-muted)]"}`} />
                <span className="truncate max-w-[160px] font-semibold">
                  {locationConsent && location ? location : "Set Location"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--lb-muted)]" />
              </button>
              {locOpen && (
                <div className="absolute right-0 mt-2 w-80 lb-card p-3.5 shadow-card z-50 space-y-2.5">
                  <div className="text-xs font-semibold">Location Sharing Consent</div>
                  <label className="flex items-start gap-2 text-xs text-[var(--lb-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={locationConsent}
                      onChange={(e) => onLocationChange(location, e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>{t.locationConsent}</span>
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => onLocationChange(e.target.value, true)}
                      placeholder="Enter address or coordinates…"
                      className="flex-1 rounded-lg border border-[var(--lb-border)] bg-[var(--lb-bg)] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={locBusy}
                      onClick={detectGpsLocation}
                      className="rounded-lg bg-brand text-white px-2.5 py-1.5 text-xs font-semibold shrink-0 disabled:opacity-50"
                    >
                      {locBusy ? "Locating…" : "Use GPS"}
                    </button>
                  </div>
                  {locError && <p className="text-[11px] text-critical">{locError}</p>}
                </div>
              )}
            </div>

            {/* System Online Pill */}
            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                online
                  ? "bg-emerald-50 text-verified border border-emerald-200/80 dark:bg-emerald-950/40"
                  : "bg-red-50 text-critical border border-red-200"
              }`}
            >
              <span className="relative flex h-2 w-2">
                {online && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-verified opacity-60" />}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${online ? "bg-verified" : "bg-critical"}`} />
              </span>
              <span>{online ? "System Online" : "Offline"}</span>
            </span>

            {/* Search (Ctrl + K) */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden xl:flex items-center gap-2 rounded-full border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-1.5 text-xs text-[var(--lb-muted)] hover:border-brand/50 transition-colors min-h-[36px]"
            >
              <Search className="h-3.5 w-3.5 text-brand" />
              <span>Search incidents…</span>
              <kbd className="rounded-md border border-[var(--lb-border)] bg-[var(--lb-card)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--lb-text)]">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("action-center")}
              aria-label="Notifications"
              className="relative p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4 text-[var(--lb-muted)]" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-critical" />
            </button>

            {/* Accessibility Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setA11yOpen((v) => !v)}
                aria-label="Accessibility controls"
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <UserCheck className="h-4 w-4 text-[var(--lb-muted)]" />
              </button>
              {a11yOpen && (
                <div className="absolute right-0 mt-2 w-72 lb-card p-3.5 shadow-card z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Accessibility &amp; Display</span>
                    <button type="button" onClick={() => setA11yOpen(false)} aria-label="Close">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["light", "dark", "high-contrast"] as ThemeMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onThemeChange(m)}
                        className={`rounded-lg px-2 py-1.5 text-[11px] font-medium border flex items-center justify-center gap-1 ${
                          theme === m
                            ? "border-brand bg-[#E0F7FA] text-[#0F766E] dark:bg-[#0D2B3E] dark:text-[#2DD4BF]"
                            : "border-[var(--lb-border)]"
                        }`}
                      >
                        {m === "light" && <Sun className="h-3 w-3" />}
                        {m === "dark" && <Moon className="h-3 w-3" />}
                        {m === "high-contrast" && <Eye className="h-3 w-3" />}
                        <span className="capitalize">{m === "high-contrast" ? "HC" : m}</span>
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>Font size</span>
                      <span>{Math.round(fontScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.9}
                      max={1.3}
                      step={0.05}
                      value={fontScale}
                      onChange={(e) => onFontScaleChange(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Reduced motion</span>
                    <input
                      type="checkbox"
                      checked={reducedMotion}
                      onChange={(e) => onReducedMotionChange(e.target.checked)}
                    />
                  </label>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenAuth}
              title={userName ? `Signed in as ${userName}` : "Sign in or create account"}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--lb-border)] bg-[var(--lb-card)] px-2.5 py-1 text-xs font-semibold hover:border-brand min-h-[36px]"
            >
              <span className="h-6 w-6 rounded-full bg-navy text-white flex items-center justify-center text-[11px] font-bold">
                {userName ? userName.slice(0, 1).toUpperCase() : "U"}
              </span>
              <span className="hidden md:inline max-w-[90px] truncate">{userName ?? "Sign In"}</span>
            </button>

            {/* Distinct Red Emergency Help Button */}
            <button
              type="button"
              onClick={onOpenSimplifiedMode}
              className="inline-flex items-center gap-1.5 rounded-full bg-critical px-4 py-1.5 text-xs font-bold text-white shadow-subtle hover:bg-red-700 min-h-[36px]"
            >
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Emergency Help</span>
            </button>
          </div>
        </header>

        {!online && (
          <div role="alert" className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-medium text-amber-900">
            {t.offlineBanner}
          </div>
        )}

        {/* Main Content */}
        <main id="main-content" className="flex-1 p-4 lg:p-7 pb-20 lg:pb-10 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--lb-border)] bg-[var(--lb-card)] flex items-center justify-around px-2 py-1"
      >
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-lg min-h-[44px] text-[11px] font-medium ${
                active ? "text-brand" : "text-[var(--lb-muted)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Help & Support Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setHelpOpen(false)}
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
                onClick={() => setHelpOpen(false)}
                aria-label="Close Help & Support"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" />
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
                      setHelpOpen(false);
                      onOpenSimplifiedMode();
                    }}
                    className="rounded-xl bg-critical px-3 py-1.5 font-semibold text-white hover:bg-red-700"
                  >
                    Emergency Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpOpen(false);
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
      )}

      {/* Global Search Modal (Ctrl+K) */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/50">
          <div className="w-full max-w-lg lb-card shadow-card overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--lb-border)]">
              <Search className="h-4 w-4 text-[var(--lb-muted)]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search incidents by ID, title, or location…"
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search">
                <X className="h-4 w-4 text-[var(--lb-muted)]" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {filteredIncidents.length === 0 ? (
                <div className="p-4 text-center text-xs text-[var(--lb-muted)]">No matching incidents.</div>
              ) : (
                filteredIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => {
                      onSelectIncident(inc.id);
                      setSearchOpen(false);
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
      )}
    </div>
  );
}
