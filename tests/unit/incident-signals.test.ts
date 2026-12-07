import { describe, expect, it } from "vitest";
import {
  buildTimeline,
  closestSentence,
  computeAssessment,
  deriveTitle,
  extractSignals,
  guidanceFor,
  incidentText,
  relatedFactsForAction,
  reportedMetrics,
} from "../../apps/frontend/src/components/incident/signals";
import type { IncidentRecord } from "../../apps/frontend/src/types/incident";

const TEXT =
  "Water level has risen to 4 feet on the ground floor of our apartment block. Three elderly residents and one infant are stranded on the second floor without power. Need evacuation boat.";

function incident(over: Partial<IncidentRecord> = {}): IncidentRecord {
  return {
    id: "LB-30B63017",
    title: "Water level is at four feet on the ground floor of an apartment block",
    category: "disaster",
    // This is what the old engine stored for the real incident.
    priority: "routine",
    verificationSummary: "Needs human review",
    actionStatusSummary: "Awaiting approval",
    createdAt: "2026-12-06T10:15:00.000Z",
    location: "Velachery, Chennai",
    locationConfirmed: false,
    detectedIntent: "Disaster response & evacuation coordination",
    peopleAffected: "See incident details",
    summary: "Water level is at four feet.",
    immediateGuidance: ["No emergency indicators found. Call 112 if symptoms worsen."],
    riskFactors: [],
    missingInformation: [],
    warnings: [],
    evidence: [
      { id: "ev-1", kind: "text", title: "Primary Incident Description", content: TEXT, timestamp: "10:15", createdAt: "2026-12-06T10:15:00.000Z", sourceLabel: "User text input", dataStatus: "live" },
    ],
    extraction: null,
    facts: [
      { id: "f1", fact: "Water level has risen to four feet on the ground floor.", source: "user", verification_status: "user_reported", independently_verified: false, requires_review: true, detailedStatus: "Needs human review", authority: "Primary input", freshness: "" },
      { id: "f2", fact: "Three elderly residents and one infant are stranded on the second floor.", source: "user", verification_status: "user_reported", independently_verified: false, requires_review: true, detailedStatus: "Needs human review", authority: "Primary input", freshness: "" },
      { id: "f3", fact: "An evacuation boat is needed.", source: "user", verification_status: "user_reported", independently_verified: false, requires_review: true, detailedStatus: "Needs human review", authority: "Primary input", freshness: "" },
    ],
    contradictions: [],
    timeline: [],
    actions: [
      { id: "a1", type: "rescue_request", priority: 1, title: "Rescue Request", reason: "Prepare a structured rescue request for responders.", responsible: "", supportingEvidence: ["Primary Incident Description"], sensitive: true, status: "pending_approval", auditTrail: [{ timestamp: "2026-12-06T10:15:00.000Z", actor: "ActionPlanner", event: "PROPOSED", detail: "x" }] },
    ],
    aiStatus: "ok",
    processingMs: 2560,
    ...over,
  };
}

describe("incident command center logic", () => {
  it("flags a stored ROUTINE assessment that the safety engine rates URGENT", () => {
    const a = computeAssessment(incident());
    expect(a.stored).toBe("routine");
    expect(a.engine.priority).toBe("urgent");
    expect(a.effective).toBe("urgent");
    expect(a.mismatch).toBe(true);
    expect(a.signals).toEqual(expect.arrayContaining(["People stranded", "Rescue or evacuation requested"]));
  });

  it("never lowers severity: a stored URGENT stays URGENT whatever the text says", () => {
    const a = computeAssessment(incident({ priority: "urgent", evidence: [], summary: "Please remind me about vitamins" , facts: [] }));
    expect(a.effective).toBe("urgent");
    expect(a.mismatch).toBe(false);
  });

  it("is unaffected by verification status", () => {
    const verified = incident({ facts: incident().facts.map((f) => ({ ...f, independently_verified: true, requires_review: false })) });
    expect(computeAssessment(verified).effective).toBe(computeAssessment(incident()).effective);
  });

  it("replaces medical wording with disaster guidance", () => {
    const steps = guidanceFor(incident(), computeAssessment(incident()), "en").join(" ");
    expect(steps).toMatch(/rescue/i);
    expect(steps).toMatch(/floodwater/i);
    expect(steps).not.toMatch(/symptom/i);
  });

  it("extracts only what was reported", () => {
    const s = extractSignals(TEXT);
    expect(s.waterLevel).toBe("4 ft");
    expect(s.people).toMatchObject({ elderly: 3, infants: 1, total: 4 });
    expect(s.floor).toBe("Second floor");
    expect(s.power).toBe("Unavailable");
  });

  it("leaves missing values null instead of inventing them", () => {
    const s = extractSignals("There is a flood near our colony");
    expect(s).toMatchObject({ waterLevel: null, floor: null, power: null });
    expect(s.people.total).toBeNull();
  });

  it("builds flood metrics for disaster incidents and shows missing ones as null", () => {
    const { profile, metrics } = reportedMetrics(incident(), TEXT);
    expect(profile).toBe("disaster");
    expect(metrics.map((m) => m.value)).toEqual(["4 ft", "4", "Second floor", "Unavailable"]);
    const empty = reportedMetrics(incident({ evidence: [], summary: "Flood in our area" }), "Flood in our area");
    expect(empty.metrics.every((m) => m.value === null)).toBe(true);
  });

  it("builds patient metrics for medical and accident metrics for road incidents", () => {
    const med = reportedMetrics(incident({ category: "medical" }), "My father, 62 years old, is unconscious and breathing normally");
    expect(med.profile).toBe("medical");
    expect(med.metrics.find((m) => m.id === "age")?.value).toBe("62 years");
    const road = reportedMetrics(incident({ category: "medical" }), "Two-wheeler collision near the flyover. Traffic is backed up 1.5 km.");
    expect(road.profile).toBe("road");
    expect(road.metrics.find((m) => m.id === "traffic")?.value).toBe("1.5 km backed up");
  });

  it("derives a concise title from the content", () => {
    expect(deriveTitle(incident(), computeAssessment(incident()), TEXT)).toBe("Flood emergency — residents stranded");
  });

  it("finds the closest sentence without claiming a backend span", () => {
    expect(closestSentence(TEXT, "An evacuation boat is needed.")).toBe("Need evacuation boat.");
    expect(closestSentence(TEXT, "zzz qqq")).toBeNull();
  });

  it("relates facts to actions by keyword and sends everything to the handover", () => {
    const i = incident();
    const [rescue] = i.actions;
    expect(relatedFactsForAction(rescue!, i.facts).length).toBeGreaterThan(0);
    expect(relatedFactsForAction({ ...rescue!, type: "generate_handover" }, i.facts)).toHaveLength(3);
  });

  it("builds a timeline from real events only, never inventing timestamps", () => {
    const i = incident();
    const tl = buildTimeline(i, computeAssessment(i));
    expect(tl[0]?.at).toBe("2026-12-06T10:15:00.000Z");
    expect(tl.find((t) => t.id === "risk")?.at).toBeNull();
    expect(tl.find((t) => t.title === "Gemini analysis completed")?.detail).toContain("2.56");
    // The PROPOSED audit entry duplicates "Actions prepared" and is not repeated.
    expect(tl.some((t) => t.id.startsWith("audit-"))).toBe(false);
    expect(incidentText(i)).toBe(TEXT);
  });
});
