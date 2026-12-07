import { describe, expect, it } from "vitest";
import { diffIncidentSnapshots } from "../../packages/shared/src/diff";

describe("Intelligent incident version comparison", () => {
  it("detects added/removed facts, new hazards, priority escalation, and stale approvals", () => {
    const diff = diffIncidentSnapshots(
      {
        priority: "high",
        location: "Chennai",
        facts: ["Water at 2 feet", "Power outage reported"],
        hazards: ["standing water"],
        unresolvedContradictions: 2,
        approvedActionIds: ["act-1", "act-2"],
      },
      {
        priority: "urgent",
        location: "Velachery, Chennai",
        facts: ["Water at 4 feet", "Power outage reported", "Infant stranded"],
        hazards: ["standing water", "submerged electrical panel"],
        unresolvedContradictions: 1,
        approvedActionIds: [],
      },
    );

    expect(diff.addedFacts).toEqual(["Water at 4 feet", "Infant stranded"]);
    expect(diff.removedFacts).toEqual(["Water at 2 feet"]);
    expect(diff.newHazards).toEqual(["submerged electrical panel"]);
    expect(diff.changedPriority).toEqual({ from: "high", to: "urgent" });
    expect(diff.resolvedContradictionsDelta).toBe(1);
    expect(diff.staleApprovals).toEqual(["act-1", "act-2"]);
  });

  it("returns no stale approvals when priority, location, and hazards are unchanged", () => {
    const diff = diffIncidentSnapshots(
      {
        priority: "high",
        location: "Chennai",
        facts: ["Power outage"],
        hazards: ["darkness"],
        unresolvedContradictions: 0,
        approvedActionIds: ["act-1"],
      },
      {
        priority: "high",
        location: "Chennai",
        facts: ["Power outage", "Torch available"],
        hazards: ["darkness"],
        unresolvedContradictions: 0,
        approvedActionIds: ["act-1"],
      },
    );
    expect(diff.addedFacts).toEqual(["Torch available"]);
    expect(diff.staleApprovals).toEqual([]);
  });
});
