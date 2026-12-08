import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Camera,
  Car,
  CheckCircle2,
  CloudRain,
  FileText,
  Flame,
  Globe,
  HeartPulse,
  Layers,
  MapPin,
  Mic,
  Newspaper,
  PhoneCall,
  Play,
  Radio,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

interface LandingPageProps {
  onSignIn: () => void;
  onGetStarted: () => void;
  onExperienceDemo: () => void;
  onOpenEmergencyMode: () => void;
}

const DEMO_TRANSFORMATIONS = [
  {
    id: "medical",
    label: "Medical Emergency",
    inputs: [
      { icon: Mic, title: "Hindi Voice Note", detail: "\"पापा के सीने में दर्द है, पसीना आ रहा है\"" },
      { icon: FileText, title: "Discharge_2024.pdf", detail: "Type 2 Diabetes · Metformin 500mg BD" },
      { icon: MapPin, title: "GPS Location", detail: "Indiranagar, Bengaluru (±25 m)" },
    ],
    outputs: [
      { label: "Priority", value: "URGENT — Cardiac red flags (deterministic)", badge: "bg-red-500/15 text-red-300 border-red-500/30" },
      { label: "Verification", value: "User reported + Document reported (Needs review)", badge: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
      { label: "Prepared Action", value: "112 Call Brief & Paramedic Handover (Awaiting approval)", badge: "bg-[#2DD4BF]/15 text-[#2DD4BF] border-[#2DD4BF]/35" },
    ],
  },
  {
    id: "flood",
    label: "Flood Rescue",
    inputs: [
      { icon: Camera, title: "Scene Photo", detail: "Ground-floor waterlogging ~4 ft" },
      { icon: CloudRain, title: "Open-Meteo Weather", detail: "Heavy rainfall · Gusts 33 km/h" },
      { icon: Activity, title: "Distress Report", detail: "3 elderly & 1 infant on 2nd floor" },
    ],
    outputs: [
      { label: "Priority", value: "URGENT — Vulnerable occupants trapped", badge: "bg-red-500/15 text-red-300 border-red-500/30" },
      { label: "Verification", value: "Weather: Live (Open-Meteo) · Report: User reported", badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
      { label: "Prepared Action", value: "SDRF / 112 Evacuation Brief (Awaiting approval)", badge: "bg-[#2DD4BF]/15 text-[#2DD4BF] border-[#2DD4BF]/35" },
    ],
  },
  {
    id: "road",
    label: "Road Accident",
    inputs: [
      { icon: Car, title: "Incident Report", detail: "Two-wheeler collision · Leg laceration" },
      { icon: Newspaper, title: "Traffic Context", detail: "Flyover corridor congested" },
      { icon: MapPin, title: "Location", detail: "Outer Ring Road (±18 m)" },
    ],
    outputs: [
      { label: "Priority", value: "HIGH — Active bleeding trauma triage", badge: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
      { label: "Verification", value: "User reported · Missing patient age & allergies", badge: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
      { label: "Prepared Action", value: "108 Ambulance Brief & First-Aid Guidance", badge: "bg-[#2DD4BF]/15 text-[#2DD4BF] border-[#2DD4BF]/35" },
    ],
  },
];

const USE_CASES = [
  {
    icon: HeartPulse,
    title: "Medical & Cardiac Triage",
    description: "Extracts symptoms, medications, and red flags from voice notes and discharge summaries for rapid 108/112 handover.",
    span: "md:col-span-2",
  },
  {
    icon: CloudRain,
    title: "Flood & Disaster Response",
    description: "Combines scene photos with live Open-Meteo weather and USGS/GDACS alerts to prioritize trapped vulnerable occupants.",
    span: "md:col-span-1",
  },
  {
    icon: Car,
    title: "Road Trauma & Collision",
    description: "Converts bystander reports and GPS coordinates into structured trauma briefs and first-aid steps.",
    span: "md:col-span-1",
  },
  {
    icon: Globe,
    title: "Multilingual & Rural Access",
    description: "Supports English and Hindi voice-to-structured-triage plus a high-legibility Simple Emergency Mode.",
    span: "md:col-span-2",
  },
  {
    icon: Flame,
    title: "Hazard & Fire Escalation",
    description: "Deterministic keyword and severity rules surface immediate evacuation and emergency service briefs.",
    span: "md:col-span-1",
  },
  {
    icon: Users,
    title: "Caregiver & Responder Sync",
    description: "Exports source-tracked handover summaries so hospitals and family members share one verified timeline.",
    span: "md:col-span-2",
  },
];

const PIPELINE_STAGES = [
  { step: "01", title: "Multimodal Capture", detail: "Voice, text, photos, PDFs & GPS" },
  { step: "02", title: "Gemini Extraction", detail: "Structured facts & intent detection" },
  { step: "03", title: "Deterministic Triage", detail: "Rule-based urgency before AI" },
  { step: "04", title: "Live Context Sync", detail: "Weather, alerts & local news feeds" },
  { step: "05", title: "Evidence Verification", detail: "Official vs. user-reported labels" },
  { step: "06", title: "Conflict & Gap Check", detail: "Flags missing allergies or contradictions" },
  { step: "07", title: "Action Synthesis", detail: "Prioritized 112/108 & care steps" },
  { step: "08", title: "Human Approval Gate", detail: "Zero autonomous external dispatch" },
];

export function LandingPage({
  onSignIn,
  onGetStarted,
  onExperienceDemo,
  onOpenEmergencyMode,
}: LandingPageProps) {
  const [demoIdx, setDemoIdx] = useState(0);
  const activeDemo = DEMO_TRANSFORMATIONS[demoIdx]!;

  return (
    <div className="min-h-screen bg-[#081C2C] text-[#F8FAFC] flex flex-col selection:bg-[#2DD4BF]/30 selection:text-[#E0F7FA]">
      {/* Subtle Ocean Intelligence Atmospheric Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/4 h-[520px] w-[520px] rounded-full bg-[#0D9488]/18 blur-[120px]" />
        <div className="absolute top-1/3 -right-32 h-[460px] w-[460px] rounded-full bg-[#2DD4BF]/12 blur-[130px]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #2DD4BF 1px, transparent 1px), linear-gradient(to bottom, #2DD4BF 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      {/* Floating Translucent Midnight Navbar */}
      <header className="sticky top-3 z-40 mx-auto w-[calc(100%-1.5rem)] max-w-7xl rounded-2xl border border-[#13354D] bg-[#081C2C]/85 backdrop-blur-xl px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 shadow-[0_12px_32px_rgba(4,14,23,0.45)]">
        <a href="#top" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] text-[#081C2C] flex items-center justify-center shadow-[0_0_20px_rgba(45,212,191,0.35)]">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <div className="font-bold text-sm sm:text-base tracking-tight text-white">LifeBridge AI</div>
            <div className="text-[10px] text-[#94A3B8] flex items-center gap-1">
              <span>Powered by Gemini</span>
              <Sparkles className="h-2.5 w-2.5 text-[#2DD4BF]" aria-hidden="true" />
            </div>
          </div>
        </a>

        <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6 text-xs font-semibold text-[#94A3B8]">
          <a href="#top" className="hover:text-[#2DD4BF] transition-colors">Home</a>
          <a href="#intelligence-core" className="hover:text-[#2DD4BF] transition-colors">Intelligence Core</a>
          <a href="#how-it-works" className="hover:text-[#2DD4BF] transition-colors">How It Works</a>
          <a href="#use-cases" className="hover:text-[#2DD4BF] transition-colors">Use Cases</a>
          <a href="#impact" className="hover:text-[#2DD4BF] transition-colors">Trust &amp; Safety</a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            className="whitespace-nowrap rounded-xl border border-[#1B4965] bg-[#0D2B3E]/70 px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#E0F7FA] hover:border-[#2DD4BF] transition-colors min-h-[38px]"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={onGetStarted}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl lb-gradient-electric px-3 sm:px-4 py-2 text-xs font-bold text-[#081C2C] shadow-[0_0_20px_rgba(45,212,191,0.3)] hover:opacity-95 transition-opacity min-h-[38px]"
          >
            <span><span className="hidden sm:inline">Launch LifeBridge</span><span className="sm:hidden">Launch</span></span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="top" className="relative z-10 flex-1">
        {/* HERO SECTION */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-10 pb-16 lg:pt-14 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2DD4BF]/30 bg-[#0D2B3E]/80 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#2DD4BF]">
              <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
              <span>OCEAN INTELLIGENCE · PUBLIC SAFETY MISSION CONTROL</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-white">
              When every second matters,{" "}
              <span className="bg-gradient-to-r from-[#2DD4BF] via-[#5EEAD4] to-[#E0F7FA] bg-clip-text text-transparent">
                intelligence becomes action.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-xl">
              LifeBridge AI transforms voice notes, incident photos, medical records, and live environmental feeds into structured, evidence-backed emergency actions — built for human clarity under pressure.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 [&>button]:w-full [&>button]:justify-center sm:[&>button]:w-auto">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-xl lb-gradient-electric px-6 py-3.5 text-sm font-bold text-[#081C2C] shadow-[0_0_28px_rgba(45,212,191,0.35)] hover:opacity-95 transition-opacity min-h-[46px]"
              >
                <span>Launch LifeBridge AI</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onExperienceDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-[#1B4965] bg-[#0D2B3E]/80 px-5 py-3.5 text-sm font-semibold text-[#E0F7FA] hover:border-[#2DD4BF] transition-colors min-h-[46px]"
              >
                <Play className="h-4 w-4 text-[#2DD4BF]" aria-hidden="true" />
                <span>Experience Live Demo</span>
              </button>
              <button
                type="button"
                onClick={onOpenEmergencyMode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3.5 text-xs font-semibold text-red-200 hover:bg-red-500/20 transition-colors min-h-[46px]"
              >
                <PhoneCall className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                <span>Simple Emergency Mode</span>
              </button>
            </div>

            {/* Trust Indicators */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {[
                { icon: Layers, label: "Multimodal intelligence" },
                { icon: ShieldCheck, label: "Evidence-backed decisions" },
                { icon: CheckCircle2, label: "Human-controlled actions" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2 rounded-xl border border-[#13354D] bg-[#0A2235]/80 px-3 py-2 text-xs font-medium text-[#E0F7FA]"
                >
                  <item.icon className="h-4 w-4 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT HERO: Emergency Response Visual + Animated Heartbeat + Floating Evidence Cards */}
          <div className="lg:col-span-6 relative">
            <div className="relative overflow-hidden rounded-3xl border border-[#1B4965] bg-[#05131F] shadow-[0_24px_60px_rgba(4,14,23,0.75)]">
              <img
                src="/hero-responders.jpg"
                alt="Indian emergency physician, rescue firefighter, ambulance and helicopter ready for coordinated response"
                className="w-full h-[360px] sm:h-[430px] object-cover object-center opacity-90"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#081C2C] via-[#081C2C]/35 to-transparent"
              />

              {/* Animated Heartbeat Waveform */}
              <svg
                aria-hidden="true"
                viewBox="0 0 420 56"
                className="absolute top-4 left-4 right-4 h-11 w-[calc(100%-2rem)] opacity-85"
                fill="none"
              >
                <path
                  d="M0 28 H95 L112 28 L122 10 L134 46 L146 18 L156 28 H230 L246 28 L256 8 L268 48 L280 16 L290 28 H420"
                  stroke="#2DD4BF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="lb-ecg-animate"
                />
              </svg>

              {/* Floating Intelligence + Evidence Cards */}
              <div className="absolute bottom-4 left-4 right-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#2DD4BF]/35 bg-[#081C2C]/90 backdrop-blur-md p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#2DD4BF]">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Gemini Intelligence Core</span>
                    </span>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300">
                      Live
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white">
                    Cardiac Red Flags · Deterministic Triage
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    Voice + Discharge PDF + GPS fused in 1.4s
                  </p>
                </div>

                <div className="rounded-2xl border border-[#1B4965] bg-[#081C2C]/90 backdrop-blur-md p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#E0F7FA]">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
                      <span>Evidence Gate</span>
                    </span>
                    <span className="font-mono text-[10px] text-amber-300">Needs Review</span>
                  </div>
                  <p className="text-xs font-semibold text-white">
                    112 Handover Brief Prepared
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    Awaiting explicit human approval
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SIGNATURE TEAL-GRADIENT GEMINI INTELLIGENCE CORE */}
        <section id="intelligence-core" className="mx-auto max-w-7xl px-4 sm:px-6 py-14 border-t border-[#13354D]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2DD4BF]">
                Signature Architecture
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                From messy real-world signals to verified, prioritized action
              </h2>
              <p className="text-xs sm:text-sm text-[#94A3B8]">
                Select a real-world scenario to inspect how the Gemini Intelligence Core connects multimodal inputs to deterministic triage, evidence verification, and human-approved actions.
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Intelligence Core Scenarios">
              {DEMO_TRANSFORMATIONS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={demoIdx === idx}
                  onClick={() => setDemoIdx(idx)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all min-h-[38px] ${
                    demoIdx === idx
                      ? "lb-gradient-electric text-[#081C2C] shadow-[0_0_16px_rgba(45,212,191,0.3)]"
                      : "border border-[#1B4965] bg-[#0D2B3E]/70 text-[#CBD5E1] hover:border-[#2DD4BF]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Multimodal Inputs */}
            <div className="lg:col-span-4 rounded-2xl border border-[#13354D] bg-[#0A2235]/80 p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                1. Multimodal Inputs
              </div>
              {activeDemo.inputs.map((inp) => (
                <div
                  key={inp.title}
                  className="rounded-xl border border-[#1B4965] bg-[#081C2C] p-3.5 flex items-start gap-3"
                >
                  <div className="h-9 w-9 rounded-lg bg-[#0D2B3E] text-[#2DD4BF] flex items-center justify-center shrink-0">
                    <inp.icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">{inp.title}</div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">{inp.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Center: Teal-Gradient Gemini Intelligence Core */}
            <div className="lg:col-span-4 rounded-2xl border border-[#2DD4BF]/40 bg-gradient-to-br from-[#0D2B3E] via-[#081C2C] to-[#0A2235] p-6 flex flex-col justify-between relative overflow-hidden shadow-[0_0_40px_rgba(13,148,136,0.18)]">
              <div className="space-y-2 relative z-10">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#2DD4BF]/15 border border-[#2DD4BF]/35 px-3 py-1 text-[11px] font-bold text-[#2DD4BF]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gemini Intelligence Core</span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  Structured Reasoning &amp; Verification
                </h3>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Extracts source-tracked facts, runs deterministic risk rules before AI synthesis, and separates verified live feeds from unverified reports.
                </p>
              </div>

              <div className="my-5 space-y-2 relative z-10">
                {[
                  "Fact extraction with source provenance",
                  "Deterministic red-flag urgency scoring",
                  "Official feed cross-check & gap detection",
                ].map((step) => (
                  <div
                    key={step}
                    className="flex items-center gap-2 rounded-xl border border-[#1B4965] bg-[#081C2C]/85 px-3 py-2 text-xs text-[#E0F7FA]"
                  >
                    <Zap className="h-3.5 w-3.5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={onExperienceDemo}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl lb-gradient-electric px-4 py-2.5 text-xs font-bold text-[#081C2C] hover:opacity-95 transition-opacity"
              >
                <span>Try Interactive Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Right: Prioritized Outputs */}
            <div className="lg:col-span-4 rounded-2xl border border-[#13354D] bg-[#0A2235]/80 p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                3. Verified Outputs &amp; Actions
              </div>
              {activeDemo.outputs.map((out) => (
                <div
                  key={out.label}
                  className="rounded-xl border border-[#1B4965] bg-[#081C2C] p-3.5 space-y-1.5"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    {out.label}
                  </div>
                  <div className={`inline-block rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${out.badge}`}>
                    {out.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BENTO GRID: SOCIETAL USE CASES */}
        <section id="use-cases" className="mx-auto max-w-7xl px-4 sm:px-6 py-14 border-t border-[#13354D]">
          <div className="space-y-2 mb-8 max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-[#2DD4BF]">
              Real-World Impact
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Built for every critical public safety scenario
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {USE_CASES.map((uc) => (
              <div
                key={uc.title}
                className={`${uc.span} rounded-2xl border border-[#13354D] bg-[#0A2235]/75 p-5 hover:border-[#2DD4BF]/50 transition-colors space-y-2.5`}
              >
                <div className="h-10 w-10 rounded-xl bg-[#0D2B3E] border border-[#1B4965] text-[#2DD4BF] flex items-center justify-center">
                  <uc.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-white">{uc.title}</h3>
                <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">{uc.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 8-STAGE PIPELINE */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 py-14 border-t border-[#13354D]">
          <div className="space-y-2 mb-8 max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-[#2DD4BF]">
              End-to-End Orchestration
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Eight transparent stages from signal to human approval
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {PIPELINE_STAGES.map((stage) => (
              <div
                key={stage.step}
                className="rounded-2xl border border-[#13354D] bg-[#0A2235]/70 p-4 space-y-1.5"
              >
                <span className="font-mono text-xs font-bold text-[#2DD4BF]">{stage.step}</span>
                <h3 className="text-sm font-bold text-white">{stage.title}</h3>
                <p className="text-xs text-[#94A3B8]">{stage.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* TRUST & RESPONSIBLE AI */}
        <section id="impact" className="mx-auto max-w-7xl px-4 sm:px-6 py-14 border-t border-[#13354D]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
            {[
              {
                icon: ShieldAlert,
                title: "Deterministic Safety Rules First",
                desc: "Red-flag triage rules run deterministically before AI generation so critical symptoms or hazards are never downplayed.",
              },
              {
                icon: ShieldCheck,
                title: "Never Autonomous Diagnosis",
                desc: "LifeBridge AI provides non-diagnostic emergency guidance and source-tracked handover briefs, never medical diagnoses.",
              },
              {
                icon: CheckCircle2,
                title: "Explicit Human Approval Gate",
                desc: "External emergency actions and call briefs remain pending until an authorized human reviews and approves them.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-[#13354D] bg-[#0A2235]/80 p-5 space-y-2">
                <item.icon className="h-6 w-6 text-[#2DD4BF]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-white">{item.title}</h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* FINAL CTA BANNER */}
          <div className="rounded-3xl border border-[#2DD4BF]/35 bg-gradient-to-r from-[#0D2B3E] via-[#0F4C5C]/50 to-[#081C2C] p-7 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2DD4BF]">
                <Rocket className="h-4 w-4" aria-hidden="true" />
                <span>Ready for Mission Control</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Turn critical signals into coordinated, verified action.
              </h2>
              <p className="text-xs sm:text-sm text-[#CBD5E1]">
                Sign in to your responder workspace or launch the live interactive demo immediately.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 w-full lg:w-auto shrink-0 [&>button]:w-full [&>button]:justify-center sm:[&>button]:w-auto">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-xl lb-gradient-electric px-6 py-3 text-sm font-bold text-[#081C2C] shadow-[0_0_24px_rgba(45,212,191,0.3)] hover:opacity-95"
              >
                <span>Launch LifeBridge AI</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onExperienceDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2DD4BF]/40 bg-[#081C2C]/80 px-5 py-3 text-sm font-semibold text-[#E0F7FA] hover:border-[#2DD4BF]"
              >
                <span>Experience Live Demo</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#13354D] bg-[#05131F] py-6 px-4 sm:px-6 text-xs text-[#94A3B8]">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold text-[#E0F7FA]">
            <HeartPulse className="h-4 w-4 text-[#2DD4BF]" aria-hidden="true" />
            <span>LifeBridge AI · From human intent to life-saving action.</span>
          </div>
          <div>Non-diagnostic emergency intelligence · Always dial 112 / 108 in life-threatening emergencies.</div>
        </div>
      </footer>
    </div>
  );
}
