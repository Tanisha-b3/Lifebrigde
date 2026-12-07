import {
  assessRisk,
  immediateGuidance,
  isDisasterContext,
  type Priority,
  type RiskAssessment,
} from "@lifebridge/shared";
import type { EvidenceItem, IncidentAction, IncidentRecord } from "../../types/incident";

type Lang = "en" | "hi";
type Fact = IncidentRecord["facts"][number];

/* ------------------------------------------------------------------ risk consistency */

const RANK: Record<Priority, number> = { routine: 0, high: 1, urgent: 2 };

export interface Assessment {
  stored: Priority;
  engine: RiskAssessment;
  /** Never lower than either the stored or the current deterministic assessment. */
  effective: Priority;
  /** The stored priority is lower than what the safety engine says today. */
  mismatch: boolean;
  /** Human-readable reasons from the deterministic engine. */
  signals: string[];
}

export const RULE_LABELS: Record<string, string> = {
  chest_pain: "Chest pain reported",
  breathing_difficulty: "Breathing difficulty reported",
  unconscious: "Unresponsive person reported",
  stroke_signs: "Possible stroke signs reported",
  severe_bleeding: "Severe bleeding reported",
  trapped_or_drowning: "People trapped or at risk of drowning",
  fire_or_smoke: "Fire or smoke reported",
  seizure: "Seizure reported",
  sweating_with_pain: "Sweating with pain reported",
  flood_hazard: "Flooding or rising water reported",
  water_level_reported: "Floodwater depth reported",
  stranded_people: "People stranded",
  rescue_requested: "Rescue or evacuation requested",
  vulnerable_people: "Vulnerable people involved (elderly, infant, child…)",
  power_loss_hazard: "Power loss or electrical hazard reported",
  gas_or_chemical: "Gas or chemical hazard reported",
  injury: "Injury or collision reported",
};

/** All the original words the person gave us. Unverified reports still count for safety. */
export function incidentText(incident: IncidentRecord): string {
  const evidence = incident.evidence
    .filter((e) => e.kind === "text" || e.kind === "audio")
    .map((e) => e.content ?? e.transcript ?? "");
  return (evidence.join(" . ").trim() || incident.summary).trim();
}

/**
 * Re-runs the deterministic engine on the original text. Verification status is deliberately not an input,
 * so an unverified report can never lower severity.
 */
export function computeAssessment(incident: IncidentRecord): Assessment {
  const text = [incidentText(incident), ...incident.facts.map((f) => f.fact)].join(" . ");
  const engine = assessRisk({ text });
  const stored = incident.priority;
  const effective = RANK[engine.priority] > RANK[stored] ? engine.priority : stored;
  const signals = engine.matchedRules
    .filter((id, i, a) => a.indexOf(id) === i)
    .map((id) => RULE_LABELS[id])
    .filter((v): v is string => Boolean(v));
  return { stored, engine, effective, mismatch: RANK[engine.priority] > RANK[stored], signals };
}

const MEDICAL_WORDING = /symptom|if things get worse|the person alone|no emergency indicators/i;

/** Approved guidance from the deterministic engine, replacing stale or domain-inappropriate stored steps. */
export function guidanceFor(incident: IncidentRecord, a: Assessment, lang: Lang): string[] {
  const profile = metricProfile(incident, incidentText(incident));
  const ctx = { domain: profile === "disaster" ? ("disaster" as const) : undefined, matchedRules: a.engine.matchedRules };
  const engineSteps = immediateGuidance(a.effective, lang, ctx);
  const disaster = isDisasterContext(ctx);
  const storedBad =
    (disaster && incident.immediateGuidance.some((s) => MEDICAL_WORDING.test(s))) ||
    (profile === "road" && incident.immediateGuidance.some((s) => /floodwater|flooded electrical/i.test(s)));
  if (a.mismatch || storedBad || incident.immediateGuidance.length === 0) {
    if (profile === "road") {
      return lang === "hi"
        ? [
            "तुरंत 112 या एम्बुलेंस 108 पर कॉल करें।",
            "दुर्घटना स्थल और यातायात से सुरक्षित दूरी बनाए रखें।",
            "गंभीर रूप से घायल व्यक्ति को तब तक न हिलाएं जब तक तत्काल खतरा न हो।",
          ]
        : [
            "Call 112 or ambulance 108 immediately.",
            "Keep a safe distance from oncoming traffic and secondary hazards.",
            "Do not move severely injured individuals unless they are in immediate danger.",
          ];
    }
    return engineSteps;
  }
  return incident.immediateGuidance;
}

/* ------------------------------------------------------------------ reported signals */

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, a: 1, an: 1, ek: 1, do: 2, teen: 3, char: 4, paanch: 5,
};
const NUM = "(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";

function toNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  if (Number.isFinite(n)) return n;
  return WORDS[raw.toLowerCase()] ?? null;
}

export interface PeopleCounts {
  elderly: number | null;
  infants: number | null;
  children: number | null;
  adults: number | null;
  /** Sum of the categories found, or an uncategorised count; null when nothing was reported. */
  total: number | null;
}

export interface ReportedSignals {
  waterLevel: string | null;
  people: PeopleCounts;
  floor: string | null;
  power: "Unavailable" | null;
}

function sumCounts(re: RegExp, text: string): number | null {
  let total = 0;
  let found = false;
  for (const m of text.matchAll(re)) {
    const n = toNumber(m[1]);
    if (n !== null) {
      total += n;
      found = true;
    }
  }
  return found ? total : null;
}

function floorLabel(raw: string): string {
  const w = raw.toLowerCase().trim();
  const map: Record<string, string> = {
    ground: "Ground floor", first: "First floor", second: "Second floor", third: "Third floor", fourth: "Fourth floor",
  };
  return map[w] ?? `${raw.replace(/(st|nd|rd|th)$/i, "")}${/\d/.test(raw) ? ordinal(raw) : ""} floor`.replace(/^\w/, (c) => c.toUpperCase());
}
function ordinal(raw: string): string {
  const n = parseInt(raw, 10);
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] ?? s[v] ?? s[0] ?? "th";
}

/** Pulls values the person actually wrote. Anything not stated stays null and is shown as "Not reported". */
export function extractSignals(text: string): ReportedSignals {
  const t = text.replace(/\s+/g, " ");

  const water = t.match(new RegExp(`(?:water|flood\\s*water|paani|pani)[^.]{0,40}?${NUM}\\s*(feet|foot|ft|metres?|meters?|inch(?:es)?)\\b`, "i"));
  let waterLevel: string | null = null;
  if (water) {
    const n = toNumber(water[1]);
    const unit = (water[2] ?? "").toLowerCase();
    if (n !== null) waterLevel = `${n} ${/^f|^ft/.test(unit) ? "ft" : /^inch/.test(unit) ? "in" : "m"}`;
  } else {
    const depth = t.match(/\b(waist|chest|neck|knee)[- ]?(deep|high)\b/i);
    if (depth) waterLevel = `${depth[1]?.toLowerCase()}-${depth[2]?.toLowerCase()}`;
  }

  const elderly = sumCounts(new RegExp(`${NUM}\\s+(?:elderly|senior|old)\\b`, "gi"), t);
  const infants = sumCounts(new RegExp(`${NUM}\\s+(?:infants?|babies|baby|newborns?)\\b`, "gi"), t);
  const children = sumCounts(new RegExp(`${NUM}\\s+(?:children|child|kids?|toddlers?)\\b`, "gi"), t);
  const adults = sumCounts(new RegExp(`${NUM}\\s+(?:adults?|men|women)\\b`, "gi"), t);
  const parts = [elderly, infants, children, adults].filter((n): n is number => n !== null);
  const generic = sumCounts(new RegExp(`${NUM}\\s+(?:people|persons|residents|members|individuals|patients?)\\b`, "gi"), t);
  const total = parts.length ? parts.reduce((a, b) => a + b, 0) : generic;

  // Floor where the people are, not where the water is.
  let floor: string | null = null;
  for (const sentence of t.split(/(?<=[.!?])\s+/)) {
    if (!/\b(stranded|trapped|stuck|marooned|waiting|are on|upstairs)\b/i.test(sentence)) continue;
    const m = sentence.match(/\b(ground|first|second|third|fourth|\d+(?:st|nd|rd|th))\s*floor\b/i);
    if (m?.[1]) {
      floor = floorLabel(m[1]);
      break;
    }
    if (/\broof(top)?\b/i.test(sentence)) {
      floor = "Rooftop";
      break;
    }
  }

  const power = /\b(no|without|lost|loss of)\s+(power|electricity)\b|\bpower\s*(cut|outage|failure)\b|\bbijli\s*(nahi|gayab)|बिजली\s*(नहीं|गुल)/i.test(t)
    ? "Unavailable"
    : null;

  return { waterLevel, people: { elderly, infants, children, adults, total }, floor, power };
}

/* ------------------------------------------------------------------ contextual metrics */

export type MetricIcon = "water" | "people" | "floor" | "power" | "age" | "state" | "bleed" | "mobility" | "vehicle" | "injury" | "traffic" | "hazard" | "breath";

export interface Metric {
  id: string;
  label: string;
  value: string | null;
  icon: MetricIcon;
}

export type MetricProfile = "disaster" | "road" | "medical";

export function metricProfile(incident: IncidentRecord, text: string): MetricProfile {
  if (incident.category === "road_safety") return "road";
  const hasFlood = /\b(flood|water level|floodwater|stranded|cyclone|landslide)\b/i.test(text);
  if (!hasFlood && /\b(collision|accident|crash|two-wheeler|vehicle|traffic)\b/i.test(text)) return "road";
  if (incident.category === "disaster" || hasFlood) return "disaster";
  return "medical";
}

function firstMatch(text: string, res: RegExp[], pick: (m: RegExpMatchArray) => string): string | null {
  for (const re of res) {
    const m = text.match(re);
    if (m) return pick(m);
  }
  return null;
}

export function reportedMetrics(incident: IncidentRecord, text: string): { profile: MetricProfile; metrics: Metric[] } {
  const profile = metricProfile(incident, text);
  const s = extractSignals(text);
  if (profile === "disaster") {
    return {
      profile,
      metrics: [
        { id: "water", label: "Reported water level", value: s.waterLevel, icon: "water" },
        { id: "people", label: "Reported people stranded", value: s.people.total !== null ? String(s.people.total) : null, icon: "people" },
        { id: "floor", label: "Reported floor", value: s.floor, icon: "floor" },
        { id: "power", label: "Reported electricity", value: s.power, icon: "power" },
      ],
    };
  }
  if (profile === "road") {
    const vehicles = firstMatch(text, [/\b(multiple\s+vehicles?|two-wheeler|motorcycle|bike|scooter|car|truck|bus|auto(?:\s*rickshaw)?|lorry|vehicles?)\b/i], (m) => m[1] ?? "");
    const traffic = firstMatch(text, [new RegExp(`traffic[^.]{0,40}?${NUM}\\s*km`, "i"), new RegExp(`${NUM}\\s*km[^.]{0,30}traffic`, "i")], (m) => `${m[1]} km backed up`);
    const injury = firstMatch(text, [/\b(deep\s+\w+\s+laceration|laceration|fracture|head injury|injur\w+|bleeding)\b/i], (m) => (m[1] ?? "").toLowerCase());
    const hazard = firstMatch(text, [/\b(fuel|petrol|diesel)\s*(leak|smell)|\b(fire|smoke|sparks?)\b/i], (m) => (m[0] ?? "").toLowerCase());
    return {
      profile,
      metrics: [
        { id: "vehicle", label: "Reported vehicle", value: vehicles ? vehicles.replace(/^\w/, (c) => c.toUpperCase()) : null, icon: "vehicle" },
        { id: "injury", label: "Reported injury", value: injury ? injury.replace(/^\w/, (c) => c.toUpperCase()) : null, icon: "injury" },
        { id: "traffic", label: "Reported traffic", value: traffic, icon: "traffic" },
        { id: "hazard", label: "Reported hazard", value: hazard ? hazard.replace(/^\w/, (c) => c.toUpperCase()) : null, icon: "hazard" },
      ],
    };
  }
  const age = incident.extraction?.age != null
    ? `${incident.extraction.age} years`
    : firstMatch(text, [/\b(\d{1,3})\s*(?:-|\s)?(?:years?|yrs?|y\/o|year[- ]old)\b/i, /(\d{1,3})\s*साल/], (m) => `${m[1]} years`);
  const consciousness = firstMatch(
    text,
    [/\b(unconscious|unresponsive|not responding|passed out|fainted)\b/i, /\b(conscious|alert|awake|responsive)\b/i],
    (m) => (m[1] ?? "").replace(/^\w/, (c) => c.toUpperCase()),
  );
  const bleeding = firstMatch(text, [/\b((?:severe|heavy|active|deep)[^.]{0,20}bleeding|bleeding[^.]{0,20}(?:heavily|a lot|actively))\b/i, /\bbleeding\b/i], (m) => (m[1] ?? m[0] ?? "").replace(/^\w/, (c) => c.toUpperCase()));
  const breathing = firstMatch(text, [/\b((?:difficulty|trouble)\s+breathing|can'?t breathe|shortness of breath)\b/i, /\b(breathing normally)\b/i], (m) => (m[1] ?? "").replace(/^\w/, (c) => c.toUpperCase()));
  return {
    profile,
    metrics: [
      { id: "age", label: "Reported patient age", value: age, icon: "age" },
      { id: "state", label: "Reported consciousness", value: consciousness, icon: "state" },
      { id: "bleed", label: "Reported bleeding", value: bleeding, icon: "bleed" },
      { id: "breath", label: "Reported breathing", value: breathing, icon: "breath" },
    ],
  };
}

/* ------------------------------------------------------------------ title */

export function deriveTitle(incident: IncidentRecord, a: Assessment, text: string): string {
  const ids = new Set(a.engine.matchedRules);
  const flood = ids.has("flood_hazard") || ids.has("water_level_reported");
  const stranded = ids.has("stranded_people") || ids.has("trapped_or_drowning");
  if (flood) {
    if (stranded) return "Flood emergency — residents stranded";
    if (ids.has("rescue_requested")) return "Flood emergency — rescue requested";
    return "Flood hazard reported";
  }
  if (ids.has("fire_or_smoke")) return "Fire or smoke emergency";
  if (ids.has("gas_or_chemical")) return "Gas or chemical hazard";
  if (metricProfile(incident, text) === "road") return a.effective === "routine" ? "Road incident reported" : "Road collision — injury reported";
  return incident.title.trim() || "Incident under review";
}

/* ------------------------------------------------------------------ stable labels */

const pad = (n: number) => String(n).padStart(2, "0");
export const evidenceLabel = (index: number) => `E-${String(index + 1).padStart(3, "0")}`;
export const factLabel = (index: number) => `F-${pad(index + 1)}`;
export const actionLabel = (index: number) => `A-${pad(index + 1)}`;

export function evidenceState(ev: EvidenceItem): { label: string; tone: "user" | "document" | "external" } {
  if (ev.kind === "weather" || ev.kind === "traffic" || ev.kind === "news") return { label: "External context", tone: "external" };
  if (ev.kind === "document" || ev.kind === "image") return { label: "Document reported", tone: "document" };
  return { label: "User reported", tone: "user" };
}

/* ------------------------------------------------------------------ evidence ↔ fact ↔ action tracing */

/** Evidence the backend's source reference points to. Mirrors the previous matching rules. */
export function evidenceForFact(fact: Fact, evidence: EvidenceItem[]): EvidenceItem[] {
  const src = fact.source.toLowerCase();
  const hits = evidence.filter(
    (ev) =>
      ev.sourceLabel.toLowerCase().includes(src) ||
      ev.title.toLowerCase().includes(src) ||
      src.includes(ev.title.toLowerCase()) ||
      (/user|text|input|report|caller/.test(src) && ev.kind === "text"),
  );
  return hits;
}

const STOP = new Set(["the", "a", "an", "of", "on", "in", "to", "is", "are", "has", "have", "and", "or", "for", "with", "at", "from", "by", "be", "was", "were", "it", "its", "our", "their", "there"]);
const tokens = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w && !STOP.has(w));

/**
 * The backend does not return character spans. This finds the sentence that shares the most words with the fact
 * so a reader can find it quickly. It is an approximation computed in the browser and is labelled as such.
 */
export function closestSentence(content: string, factText: string): string | null {
  const want = new Set(tokens(factText));
  if (want.size === 0) return null;
  let best: { s: string; score: number } | null = null;
  for (const s of content.split(/(?<=[.!?])\s+/)) {
    const have = tokens(s);
    if (have.length === 0) continue;
    const score = have.filter((w) => want.has(w)).length / want.size;
    if (!best || score > best.score) best = { s: s.trim(), score };
  }
  return best && best.score >= 0.34 ? best.s : null;
}

const ACTION_KEYWORDS: Record<string, RegExp> = {
  rescue_request: /stranded|trapped|boat|evacuat|rescue|water|flood|elderly|infant|child|power|floor/i,
  share_location: /location|address|floor|apartment|block|near|road|street|colony|velachery|flyover/i,
  find_facility: /injur|bleed|pain|patient|conscious|laceration|hospital|breath/i,
  emergency_call: /stranded|trapped|bleed|unconscious|fire|pain|breath|flood|rescue/i,
};

/** Facts that plausibly support an action. Inferred by keyword in the browser: the backend links actions to the whole incident. */
export function relatedFactsForAction(action: IncidentAction, facts: Fact[]): Fact[] {
  if (action.type === "generate_handover") return facts;
  const re = ACTION_KEYWORDS[action.type];
  return re ? facts.filter((f) => re.test(f.fact)) : [];
}

export const ACTION_META: Record<string, { title: string; hi: string; verb: string; sensitiveVerb: string }> = {
  rescue_request: { title: "Rescue Request", hi: "बचाव अनुरोध", verb: "Prepare Request", sensitiveVerb: "Review & Approve" },
  generate_handover: { title: "Generate Handover", hi: "हैंडओवर तैयार करें", verb: "Prepare Handover", sensitiveVerb: "Review & Approve" },
  share_location: { title: "Share Location", hi: "स्थान साझा करें", verb: "Prepare Location", sensitiveVerb: "Review & Approve" },
  find_facility: { title: "Find Facility", hi: "नज़दीकी सुविधा खोजें", verb: "Prepare Lookup", sensitiveVerb: "Review & Approve" },
  emergency_call: { title: "Emergency Call", hi: "आपातकालीन कॉल", verb: "Open Emergency Assistance", sensitiveVerb: "Open Emergency Assistance" },
};

export const ACTION_STATUS: Record<IncidentAction["status"], { label: string; hi: string; tone: "amber" | "teal" | "green" | "red" | "slate" }> = {
  recommended: { label: "Recommended", hi: "अनुशंसित", tone: "teal" },
  pending_approval: { label: "Awaiting approval", hi: "अनुमोदन प्रतीक्षित", tone: "amber" },
  approved: { label: "Approved", hi: "अनुमोदित", tone: "green" },
  executing: { label: "Execution pending", hi: "निष्पादन लंबित", tone: "amber" },
  prepared: { label: "Prepared · manual sharing", hi: "तैयार · मैन्युअल साझाकरण", tone: "green" },
  completed: { label: "Completed · nothing dispatched", hi: "पूर्ण · कुछ भेजा नहीं गया", tone: "green" },
  failed: { label: "Failed", hi: "विफल", tone: "red" },
  unavailable: { label: "Outcome unknown", hi: "परिणाम अज्ञात", tone: "slate" },
};

/* ------------------------------------------------------------------ timeline (real events only) */

export interface TimelineItem {
  id: string;
  title: string;
  detail: string;
  actor: string;
  source: string;
  /** ISO timestamp when the system recorded one. Never invented. */
  at: string | null;
}

const isIso = (s: string | undefined): s is string => !!s && !Number.isNaN(Date.parse(s)) && /\d{4}-\d{2}-\d{2}/.test(s);

export function buildTimeline(incident: IncidentRecord, a: Assessment): TimelineItem[] {
  const items: TimelineItem[] = [];
  items.push({
    id: "created", title: "Incident created", detail: `Incident ${incident.id} opened from a user report.`,
    actor: "User", source: "Incident intake", at: isIso(incident.createdAt) ? incident.createdAt : null,
  });
  incident.evidence.forEach((ev, i) => {
    items.push({
      id: `ev-${ev.id}`, title: `Evidence received — ${evidenceLabel(i)}`, detail: `${ev.title} (${ev.sourceLabel})`,
      actor: "User", source: ev.sourceLabel, at: isIso(ev.createdAt) ? ev.createdAt : null,
    });
  });
  items.push({
    id: "risk", title: "Risk assessment performed",
    detail: `Deterministic safety engine assessed ${a.stored.toUpperCase()}${a.mismatch ? `; re-check on this page assesses ${a.effective.toUpperCase()}` : ""}.`,
    actor: "Safety engine", source: "Deterministic rules", at: null,
  });
  items.push(
    incident.aiStatus === "ok"
      ? { id: "ai", title: "Gemini analysis completed", detail: `Completed in ${(incident.processingMs / 1000).toFixed(2)} s.`, actor: "Gemini", source: "AI extraction", at: null }
      : { id: "ai", title: "AI analysis unavailable", detail: "Rule-based fallback was used; no AI summary was generated.", actor: "System", source: "Fallback", at: null },
  );
  if (incident.facts.length) {
    items.push({ id: "facts", title: "Facts extracted", detail: `${incident.facts.length} facts extracted and source-tagged.`, actor: incident.aiStatus === "ok" ? "Gemini" : "System", source: "Extraction", at: null });
    const review = incident.facts.filter((f) => f.requires_review).length;
    items.push({ id: "verify", title: "Verification check performed", detail: `${incident.facts.length - review} verified against an official source, ${review} need review.`, actor: "Verification engine", source: "Provenance rules", at: null });
  }
  if (incident.actions.length) {
    items.push({ id: "actions", title: "Actions prepared", detail: `${incident.actions.length} recommended actions awaiting your review.`, actor: "Action planner", source: "Domain adapter", at: null });
  }
  const audit = incident.actions.flatMap((act) =>
    act.auditTrail
      .filter((t) => t.event.toUpperCase() !== "PROPOSED" && t.event !== "Recommended")
      .map((t, i) => ({
        id: `audit-${act.id}-${i}`, title: `${ACTION_META[act.type]?.title ?? act.title}: ${t.event.toLowerCase()}`,
        detail: t.detail, actor: t.actor, source: "Action audit trail", at: isIso(t.timestamp) ? t.timestamp : null,
      })),
  );
  audit.sort((x, y) => (x.at ?? "").localeCompare(y.at ?? ""));
  return [...items, ...audit];
}
