import type { Extraction, Fact } from "./schemas";

export interface Contradiction {
  key: string;
  values: { value: string; source: string }[];
}

/** Finds the same keyed claim with different values across different sources. */
export function findContradictions(facts: Extraction["facts"]): Contradiction[] {
  const byKey = new Map<string, Map<string, Set<string>>>();
  for (const f of facts) {
    if (!f.key || !f.value) continue;
    const key = f.key.toLowerCase().trim();
    const value = f.value.toLowerCase().trim();
    const values = byKey.get(key) ?? new Map<string, Set<string>>();
    const sources = values.get(value) ?? new Set<string>();
    sources.add(f.source);
    values.set(value, sources);
    byKey.set(key, values);
  }
  const out: Contradiction[] = [];
  for (const [key, values] of byKey) {
    // A conflict needs differing values reported by different sources; two values from one source
    // (e.g. two symptoms sharing a key) are not a contradiction.
    const allSources = new Set([...values.values()].flatMap((src) => [...src]));
    if (values.size > 1 && allSources.size > 1) {
      out.push({
        key,
        values: [...values].flatMap(([value, sources]) => [...sources].map((source) => ({ value, source }))),
      });
    }
  }
  return out;
}

const DOCUMENT_SOURCE = /\.(pdf|png|jpe?g|webp)$/i;

/**
 * Builds evidence-tracked facts. Verification status is derived ONLY from
 * provenance and contradiction checks, never from any model confidence.
 * Nothing is "independently verified" without an official source match.
 */
export function buildFacts(
  facts: Extraction["facts"],
  contradictions: Contradiction[],
  officialMatches: ReadonlySet<string> = new Set(),
): Fact[] {
  const contradicted = new Set(contradictions.map((c) => c.key));
  return facts.map((f) => {
    const isContradicted = !!f.key && contradicted.has(f.key.toLowerCase().trim());
    const official = officialMatches.has(f.fact);
    return {
      fact: f.fact,
      source: f.source,
      verification_status: isContradicted
        ? "contradicted"
        : official
          ? "official_source"
          : DOCUMENT_SOURCE.test(f.source)
            ? "document_reported"
            : "user_reported",
      independently_verified: official && !isContradicted,
      requires_review: !official || isContradicted,
    };
  });
}

export interface Freshness {
  fresh: boolean;
  ageMinutes: number;
  warning: string | null;
}

export function checkFreshness(fetchedAtIso: string, maxAgeMinutes: number, now = Date.now()): Freshness {
  const t = Date.parse(fetchedAtIso);
  if (Number.isNaN(t)) return { fresh: false, ageMinutes: Infinity, warning: "Data timestamp is invalid" };
  const ageMinutes = Math.max(0, Math.round((now - t) / 60000));
  const fresh = ageMinutes <= maxAgeMinutes;
  return {
    fresh,
    ageMinutes,
    warning: fresh ? null : `Data is ${ageMinutes} minutes old and may be outdated`,
  };
}
