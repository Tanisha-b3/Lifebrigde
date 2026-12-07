import type { Priority } from "./schemas";

interface Rule {
  id: string;
  priority: Priority;
  patterns: RegExp[];
}

// English, Hinglish (romanised Hindi) and Devanagari triggers.
const RULES: Rule[] = [
  {
    id: "chest_pain",
    priority: "urgent",
    patterns: [/chest\s*(pain|pressure|tightness)/i, /chest\s*(mein|me)\s*dard/i, /सीने\s*में\s*(?:तेज\s*)?दर्द/],
  },
  {
    id: "breathing_difficulty",
    priority: "urgent",
    patterns: [/(can'?t|cannot|difficulty|trouble|not)\s*breath/i, /shortness of breath|choking/i, /saans\s*(nahi|lene)/i, /सांस\s*(नहीं|लेने)/],
  },
  {
    id: "unconscious",
    priority: "urgent",
    patterns: [/unconscious|unresponsive|passed out|fainted/i, /behosh/i, /बेहोश/],
  },
  {
    id: "stroke_signs",
    priority: "urgent",
    patterns: [/face drooping|slurred speech|sudden weakness|stroke/i, /लकवा/],
  },
  {
    id: "severe_bleeding",
    priority: "urgent",
    patterns: [/severe bleeding|heavy bleeding|bleeding (heavily|a lot)|won'?t stop bleeding|bleeding that (?:will not|won't) stop/i, /bahut\s*khoon/i, /बहुत\s*खून/],
  },
  {
    id: "trapped_or_drowning",
    priority: "urgent",
    patterns: [/trapped|drowning|stranded on (a )?roof|being swept/i, /phans(e|a)\s*hu/i, /फंसे/],
  },
  {
    id: "fire_or_smoke",
    priority: "urgent",
    patterns: [
      /\b(fire|flames?|burning|explosion|gas leak)\b|smoke|short[- ]circuit/i,
      /\baag\b|aag\s*lag/i,
      /आग|धुआँ|धुआं|विस्फोट/,
    ],
  },
  {
    id: "seizure",
    priority: "urgent",
    patterns: [/seizure|convulsion/i, /दौरा/],
  },
  {
    id: "sweating_with_pain",
    priority: "high",
    patterns: [/excessive sweating|sweating a lot/i, /pasina/i, /पसीना/],
  },
  {
    id: "flood_hazard",
    priority: "high",
    patterns: [
      /flood|landslide|cyclone|inundat|submerged|waterlogg/i,
      // "water level has risen", "water is rising", "water entered the house", "water came inside"
      /water\s+(level\s+)?(has\s+|have\s+|is\s+|are\s+|keeps?\s+|was\s+)?(ris(?:en|ing|e)|increas\w*|enter(?:ed|ing)|came\s+in|coming\s+in|inside|logged)/i,
      /(rising|risen)\s+water/i,
      // Hinglish / Devanagari
      /\b(paani|pani|jal)\s*(bhar|ghus|aa\s*gay|badh|chadh)/i,
      /बाढ़|बाढ़|पानी\s*(भर|घुस|बढ़)/,
    ],
  },
  {
    id: "water_level_reported",
    priority: "high",
    patterns: [
      /\b(water|floodwater|paani|pani)\b[^.]{0,40}?\b\d+(\.\d+)?\s*(feet|foot|ft|metres?|meters?|inch(es)?)\b/i,
      /\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(feet|foot|ft|metres?|meters?)\s*(?:of\s+)?(water|floodwater)\b/i,
      /\b(waist|chest|neck|knee)[- ]?(deep|high)\b/i,
      /\b(ground|first)\s*floor\b[^.]{0,40}\b(water|flood)|\b(water|flood)\b[^.]{0,60}\b(ground|first)\s*floor/i,
    ],
  },
  {
    id: "stranded_people",
    priority: "high",
    patterns: [
      /\b(stranded|marooned|cut\s*off|can'?t\s*(get|come)\s*out|unable\s*to\s*(leave|evacuate|get\s*out))\b/i,
      /\bphas\s*(gay(e|i)|e\s*hue?|a\s*hua|i\s*hui)\b|\bphans\s*gay/i,
      /फँस|फंस|घिरे\s*हुए|निकल\s*नहीं/,
    ],
  },
  {
    id: "rescue_requested",
    priority: "urgent",
    patterns: [
      /\b(need|needs|require|send|want|request(ing)?|bring)\b[^.]{0,30}\b(evacuation|rescue|boat|helicopter|ndrf|sdrf)\b/i,
      /\b(evacuation|rescue)\s+(boat|team|help|assistance|operation)\b|\b(ndrf|sdrf)\b/i,
      /\b(bachao|bachaiye|naav|nav|boat)\s*(chahiye|bhejo|bhejiye|lao)|\bmadad\s*(chahiye|karo)|\bbachao\b/i,
      /बचाओ|बचाइए|नाव\s*(चाहिए|भेज)|रेस्क्यू|मदद\s*चाहिए/,
    ],
  },
  {
    id: "vulnerable_people",
    priority: "routine", // only escalates in combination with a hazard (see assessRisk)
    patterns: [
      /\b(elderly|senior\s*citizens?|old\s*(man|woman|people|age)|infants?|babies|baby|newborn|toddlers?|child(ren)?|kids?|pregnant|disabled|bedridden|wheelchair|patients?|grand(mother|father|parents?|ma|pa)|(can'?t|cannot|unable\s*to)\s*walk|immobile)\b/i,
      /\b(budh(e|a|i)|bujurg|bachch(a|e|i)|shishu|bimar)\b/i,
      /बुज़ुर्ग|बुजुर्ग|बूढ़े|बच्च(ा|े|ी)|शिशु|गर्भवती|बीमार/,
    ],
  },
  {
    id: "power_loss_hazard",
    priority: "routine", // contextual; escalates only in combination
    patterns: [
      /\b(no|without|lost|loss of)\s+(power|electricity|light)\b|\bpower\s*(cut|outage|failure)\b|\blive\s*wire|\belectric(al)?\s*(shock|hazard)\b/i,
      /\b(bijli|light)\s*(nahi|gayab|chali)/i,
      /बिजली\s*(नहीं|गुल|चली)/,
    ],
  },
  {
    id: "fire_or_smoke",
    priority: "urgent",
    patterns: [/\b(fire|smoke|flames|burning|explosion|transformer)\b.*\b(alarm|evacuat|building|storey|floor|basement)\b|\bthick\s+black\s+smoke\b|\bfire\s+alarm\b/i, /आग\s*(लग|लगी)/],
  },
  {
    id: "gas_or_chemical",
    priority: "urgent",
    patterns: [
      /\b(gas\s*leak|chemical(\s*\/\s*gas)?\s*(odor|smell|spill|leak)|gas\s*(odor|smell)|toxic\s*fumes)\b/i,
      /\b(coughing|eye\s*irritation).*\b(gas|chemical|fumes|smoke)\b/i,
      /गैस\s*लीक/,
    ],
  },
  {
    id: "injury",
    priority: "high",
    patterns: [/fracture|broken (leg|arm|bone)|accident|collision/i, /दुर्घटना/],
  },
];

export interface RiskAssessment {
  priority: Priority;
  requiresMedicalReview: boolean;
  /** Always null: the system never diagnoses. */
  diagnosis: null;
  matchedRules: string[];
}

export interface RiskInput {
  symptoms?: string[];
  text?: string;
}

const RANK: Record<Priority, number> = { routine: 0, high: 1, urgent: 2 };

export function maxPriority(a: Priority, b: Priority): Priority {
  return RANK[a] >= RANK[b] ? a : b;
}

/** Deterministic, offline-capable triage. Runs before (and independently of) any AI call. */
export function assessRisk(input: RiskInput): RiskAssessment {
  const haystack = [...(input.symptoms ?? []), input.text ?? ""].join(" . ");
  const matched = RULES.filter((r) => r.patterns.some((p) => p.test(haystack)));
  let priority: Priority = "routine";
  for (const m of matched) priority = maxPriority(priority, m.priority);
  // Combination rule: pain/chest signals plus sweating should never be below urgent.
  const ids = new Set(matched.map((m) => m.id));
  if (ids.has("sweating_with_pain") && ids.has("chest_pain")) priority = "urgent";
  // Disaster combinations: a hazard plus people in danger is never below urgent. These rules look only at
  // the reported situation, never at verification status, so unverified reports still escalate.
  const waterHazard = ids.has("flood_hazard") || ids.has("water_level_reported");
  const peopleAtRisk = ids.has("stranded_people") || ids.has("vulnerable_people") || ids.has("trapped_or_drowning");
  if (waterHazard && (peopleAtRisk || ids.has("rescue_requested"))) priority = "urgent";
  if (ids.has("stranded_people") && ids.has("vulnerable_people")) priority = maxPriority(priority, "high");
  if (ids.has("rescue_requested") && ids.has("stranded_people")) priority = "urgent";
  if (waterHazard && ids.has("power_loss_hazard")) priority = maxPriority(priority, "high");
  return {
    priority,
    requiresMedicalReview: priority !== "routine",
    diagnosis: null,
    matchedRules: matched.map((m) => m.id),
  };
}

export const EMERGENCY_CONTACTS_IN = [
  { label: "National emergency number", number: "112" },
  { label: "Ambulance", number: "108" },
  { label: "Medical advice / ambulance", number: "102" },
  { label: "Fire", number: "101" },
  { label: "Police", number: "100" },
  { label: "National Disaster Management helpline", number: "1078" },
] as const;

export interface GuidanceContext {
  domain?: "medical" | "disaster";
  /** Rule ids from assessRisk(); disaster ids switch to disaster guidance even without a domain. */
  matchedRules?: string[];
}

const DISASTER_RULE_IDS = new Set([
  "flood_hazard",
  "water_level_reported",
  "stranded_people",
  "rescue_requested",
  "trapped_or_drowning",
]);

/** True when the assessment came from a flood/rescue style situation rather than a medical one. */
export function isDisasterContext(ctx?: GuidanceContext): boolean {
  if (ctx?.domain === "disaster") return true;
  if (ctx?.domain === "medical") return false;
  return (ctx?.matchedRules ?? []).some((id) => DISASTER_RULE_IDS.has(id));
}

function disasterGuidance(priority: Priority, lang: "en" | "hi"): string[] {
  if (lang === "hi") {
    const rescue = [
      "तुरंत 112 या आपदा हेल्पलाइन 1078 पर बचाव सहायता माँगें।",
      "यदि इमारत सुरक्षित है तो बाढ़ के पानी से ऊपर रहें; पानी में न उतरें और न पार करें।",
      "बिजली के उपकरणों और पानी में डूबे बिजली वाले हिस्सों से दूर रहें।",
      "बचावकर्मियों को सुरक्षित, दिखने वाली जगह से संकेत दें (टॉर्च, चमकीला कपड़ा)।",
      "बुज़ुर्गों और शिशु को साथ रखें, गर्म और सूखा रखें, और अपना स्थान तैयार रखें।",
    ];
    return priority === "urgent" ? rescue : rescue.slice(0, 3);
  }
  const rescue = [
    "Request emergency rescue now: call 112 (disaster helpline 1078).",
    "Stay above the floodwater if the structure is safe; do not enter or cross floodwater.",
    "Stay away from electrical equipment and any flooded electrical areas.",
    "Signal rescuers from a safe, visible location (torch, bright cloth).",
    "Keep vulnerable people together, warm and dry, and keep your exact location ready.",
  ];
  return priority === "urgent" ? rescue : rescue.slice(0, 3);
}

export function immediateGuidance(priority: Priority, lang: "en" | "hi", ctx?: GuidanceContext): string[] {
  if (priority !== "routine" && isDisasterContext(ctx)) return disasterGuidance(priority, lang);
  if (priority === "urgent") {
    return lang === "hi"
      ? ["अभी 112 पर कॉल करें।", "व्यक्ति को अकेला न छोड़ें।", "अपना स्थान तैयार रखें।"]
      : ["Call 112 now.", "Do not leave the person alone.", "Keep your location ready."];
  }
  if (priority === "high") {
    return lang === "hi"
      ? ["जल्द चिकित्सा या आपातकालीन सहायता लें।", "स्थिति बिगड़े तो 112 पर कॉल करें।"]
      : ["Seek medical or emergency help soon.", "Call 112 if things get worse."];
  }
  return lang === "hi"
    ? ["आपातकालीन संकेत नहीं मिले। लक्षण बढ़ें तो 112 पर कॉल करें।"]
    : ["No emergency indicators found. Call 112 if symptoms worsen."];
}
