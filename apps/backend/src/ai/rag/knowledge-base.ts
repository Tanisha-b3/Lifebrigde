export interface GroundedKnowledgeEntry {
  id: string;
  domain: "medical" | "disaster" | "general";
  keywords: string[];
  title: string;
  authority: string;
  jurisdiction: string;
  version: string;
  publishedAt: string;
  sourceUrl: string;
  excerpt: string;
}

/**
 * Curated, versioned emergency guidance excerpts from authoritative public-safety bodies.
 * Never used to diagnose, prescribe, or guarantee route/structural safety.
 */
export const KNOWLEDGE_BASE: GroundedKnowledgeEntry[] = [
  {
    id: "KB-WHO-CARDIAC-01",
    domain: "medical",
    keywords: ["chest pain", "cardiac", "heart", "sweating", "left arm", "shortness of breath", "सीने में दर्द"],
    title: "Acute Chest Pain & Suspected Cardiac Emergency",
    authority: "WHO / ICRC Basic Emergency Care",
    jurisdiction: "Global / India (108 / 112)",
    version: "2024.1",
    publishedAt: "2024-03-15",
    sourceUrl: "https://www.who.int/publications/i/item/basic-emergency-care-approach-to-the-acutely-ill-and-injured",
    excerpt:
      "Call emergency medical services immediately (108/112 in India). Keep the person resting in a comfortable sitting position, loosen tight clothing, and do not leave them alone. Do not administer unprescribed medications.",
  },
  {
    id: "KB-ICRC-BLEED-01",
    domain: "medical",
    keywords: ["bleeding", "laceration", "wound", "hemorrhage", "accident", "collision", "trauma"],
    title: "Severe Bleeding & Road Trauma First Aid",
    authority: "ICRC / Indian Red Cross First Aid",
    jurisdiction: "India",
    version: "2023.2",
    publishedAt: "2023-11-01",
    sourceUrl: "https://www.indianredcross.org/ircs/program/FirstAid",
    excerpt:
      "Apply firm, direct pressure with a clean cloth to control visible bleeding. Do not move a person with suspected neck or spine injury unless there is immediate danger such as fire or traffic.",
  },
  {
    id: "KB-NDMA-FLOOD-01",
    domain: "disaster",
    keywords: ["flood", "waterlogging", "stranded", "water", "rain", "boat", "evacuation", "बाढ़"],
    title: "Urban Flood & Stranded Occupant Safety",
    authority: "National Disaster Management Authority (NDMA)",
    jurisdiction: "India",
    version: "2024.1",
    publishedAt: "2024-06-01",
    sourceUrl: "https://ndma.gov.in/Natural-Hazards/Floods",
    excerpt:
      "Move to higher floors or elevated ground. Switch off main electrical supply and gas if water enters the premises. Do not walk or drive through moving floodwater; dial 112 or 1078 for rescue.",
  },
  {
    id: "KB-NDMA-FIRE-01",
    domain: "disaster",
    keywords: ["fire", "smoke", "burn", "gas leak", "explosion", "आग"],
    title: "Fire & Smoke Exposure Emergency Protocol",
    authority: "NDMA / Fire Services India",
    jurisdiction: "India (101 / 112)",
    version: "2023.1",
    publishedAt: "2023-08-20",
    sourceUrl: "https://ndma.gov.in/Man-made-Hazards/Fire",
    excerpt:
      "Evacuate immediately using stairs, never elevators. Stay low under smoke, cover nose and mouth with a damp cloth if safe, and call 101 or 112 from a safe outdoor location.",
  },
  {
    id: "KB-NDMA-QUAKE-01",
    domain: "disaster",
    keywords: ["earthquake", "tremor", "building", "collapse", "seismic"],
    title: "Earthquake & Structural Hazard Safety",
    authority: "NDMA / USGS",
    jurisdiction: "India",
    version: "2024.1",
    publishedAt: "2024-01-10",
    sourceUrl: "https://ndma.gov.in/Natural-Hazards/Earthquakes",
    excerpt:
      "Drop, Cover, and Hold On during shaking. Once shaking stops, evacuate damaged structures cautiously, watch for falling debris or gas leaks, and await official inspection.",
  },
  {
    id: "KB-INDIA-HELP-01",
    domain: "general",
    keywords: ["emergency", "112", "108", "ambulance", "police", "help", "rescue"],
    title: "Official Indian Emergency Helpline Directory",
    authority: "Ministry of Home Affairs (ERSS-112)",
    jurisdiction: "India",
    version: "2025.1",
    publishedAt: "2025-01-01",
    sourceUrl: "https://112.gov.in/",
    excerpt:
      "National Emergency Response Support System: 112 (All emergencies), 108 (Ambulance), 101 (Fire), 100 (Police), 1078 (Disaster Management).",
  },
];

export interface GroundedCitation {
  id: string;
  title: string;
  authority: string;
  jurisdiction: string;
  version: string;
  publishedAt: string;
  sourceUrl: string;
  excerpt: string;
  matchScore: number;
}

export function retrieveGroundedGuidance(
  query: string,
  domain?: "medical" | "disaster" | "general",
  limit = 3,
): GroundedCitation[] {
  const q = query.toLowerCase();
  const scored = KNOWLEDGE_BASE.map((entry) => {
    let score = 0;
    if (domain && entry.domain === domain) score += 2;
    for (const kw of entry.keywords) {
      if (q.includes(kw.toLowerCase())) score += 3;
    }
    return { entry, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  if (scored.length === 0) {
    const fallback = KNOWLEDGE_BASE.find((e) => e.id === "KB-INDIA-HELP-01")!;
    return [{
      id: fallback.id,
      title: fallback.title,
      authority: fallback.authority,
      jurisdiction: fallback.jurisdiction,
      version: fallback.version,
      publishedAt: fallback.publishedAt,
      sourceUrl: fallback.sourceUrl,
      excerpt: fallback.excerpt,
      matchScore: 1,
    }];
  }

  return scored.map(({ entry, score }) => ({
    id: entry.id,
    title: entry.title,
    authority: entry.authority,
    jurisdiction: entry.jurisdiction,
    version: entry.version,
    publishedAt: entry.publishedAt,
    sourceUrl: entry.sourceUrl,
    excerpt: entry.excerpt,
    matchScore: score,
  }));
}
