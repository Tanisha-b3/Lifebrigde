import type { Priority } from "./schemas";

export interface IncidentSnapshot {
  priority: Priority;
  location?: string;
  facts: string[];
  hazards: string[];
  unresolvedContradictions: number;
  approvedActionIds: string[];
}

export interface IncidentDiff {
  addedFacts: string[];
  removedFacts: string[];
  newHazards: string[];
  changedPriority: { from: Priority; to: Priority } | null;
  resolvedContradictionsDelta: number;
  staleApprovals: string[];
}

/**
 * Compares two incident snapshots and identifies newly reported/removed facts,
 * hazards, risk escalations, resolved contradictions, and stale approvals.
 */
export function diffIncidentSnapshots(prev: IncidentSnapshot, next: IncidentSnapshot): IncidentDiff {
  const prevFacts = new Set(prev.facts);
  const nextFacts = new Set(next.facts);
  const prevHazards = new Set(prev.hazards);

  const addedFacts = next.facts.filter((f) => !prevFacts.has(f));
  const removedFacts = prev.facts.filter((f) => !nextFacts.has(f));
  const newHazards = next.hazards.filter((h) => !prevHazards.has(h));
  const changedPriority = prev.priority !== next.priority ? { from: prev.priority, to: next.priority } : null;
  const resolvedContradictionsDelta = Math.max(0, prev.unresolvedContradictions - next.unresolvedContradictions);

  const materialChange =
    changedPriority !== null || (prev.location ?? "") !== (next.location ?? "") || newHazards.length > 0;
  const staleApprovals = materialChange ? [...prev.approvedActionIds] : [];

  return {
    addedFacts,
    removedFacts,
    newHazards,
    changedPriority,
    resolvedContradictionsDelta,
    staleApprovals,
  };
}
