export interface EvidenceClaimInput {
  id: string;
  source: string;
  text: string;
}

export interface CrossSourceFinding {
  kind: "corroboration" | "numeric_conflict" | "missing_context";
  summary: string;
  evidenceIds: string[];
}

export interface EvidenceReasoningResult {
  corroborationScore: number;
  findings: CrossSourceFinding[];
  note: string;
}

const NUMBER_WORD: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

function extractPeopleCounts(text: string): number[] {
  const counts: number[] = [];
  const regex = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:people|persons|residents?|injured|victims?|casualties|patients?)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const raw = m[1]!.toLowerCase();
    const n = NUMBER_WORD[raw] ?? Number(raw);
    if (Number.isFinite(n)) counts.push(n);
  }
  return counts;
}

/**
 * Reasons across multiple evidence items to detect numeric conflicts and corroboration.
 * Multiple agreeing user reports can increase corroboration, but never mark a fact as officially verified.
 */
export function reasonAcrossEvidence(claims: EvidenceClaimInput[]): EvidenceReasoningResult {
  const findings: CrossSourceFinding[] = [];
  const countsByClaim = claims.map((c) => ({ ...c, counts: extractPeopleCounts(c.text) }));
  const allCounts = countsByClaim.flatMap((c) => c.counts);
  const uniqueCounts = [...new Set(allCounts)];

  if (uniqueCounts.length > 1) {
    const involved = countsByClaim.filter((c) => c.counts.length > 0).map((c) => c.id);
    findings.push({
      kind: "numeric_conflict",
      summary: `Conflicting people/injury counts reported across sources (${uniqueCounts.join(" vs ")}). Confirm exact count before dispatch.`,
      evidenceIds: involved,
    });
  }

  if (claims.length > 1 && uniqueCounts.length <= 1) {
    findings.push({
      kind: "corroboration",
      summary: `${claims.length} evidence sources aligned without conflicting casualty counts (still requires official confirmation).`,
      evidenceIds: claims.map((c) => c.id),
    });
  }

  if (claims.length === 1) {
    findings.push({
      kind: "missing_context",
      summary: "Single user/document source only; corroborating evidence or official confirmation is not yet attached.",
      evidenceIds: [claims[0]!.id],
    });
  }

  const corroborationScore = claims.length > 1 && uniqueCounts.length <= 1 ? 0.75 : claims.length === 1 ? 0.35 : 0.2;

  return {
    corroborationScore,
    findings,
    note: "Cross-source agreement increases corroboration but never equals official verification.",
  };
}
