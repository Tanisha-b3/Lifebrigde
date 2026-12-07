import { describe, expect, it } from "vitest";
import { buildFacts, checkFreshness, findContradictions } from "@lifebridge/shared";

const facts = [
  { fact: "Age 62", source: "user_message", key: "age", value: "62" },
  { fact: "Age 72", source: "report.pdf", key: "age", value: "72" },
  { fact: "Has diabetes", source: "report.pdf" },
  { fact: "Takes metformin", source: "user_message" },
];

describe("evidence verification", () => {
  it("highlights contradictions across sources", () => {
    const c = findContradictions(facts);
    expect(c).toHaveLength(1);
    expect(c[0]?.key).toBe("age");
  });
  it("never marks anything independently verified without an official source", () => {
    const built = buildFacts(facts, findContradictions(facts));
    expect(built.every((f) => f.independently_verified === false)).toBe(true);
    expect(built.every((f) => f.requires_review)).toBe(true);
  });
  it("labels provenance correctly", () => {
    const built = buildFacts(facts, []);
    expect(built.find((f) => f.fact === "Has diabetes")?.verification_status).toBe("document_reported");
    expect(built.find((f) => f.fact === "Takes metformin")?.verification_status).toBe("user_reported");
  });
  it("marks contradicted facts", () => {
    const built = buildFacts(facts, findContradictions(facts));
    expect(built.filter((f) => f.verification_status === "contradicted")).toHaveLength(2);
  });
  it("warns on stale data", () => {
    const old = new Date(Date.now() - 3 * 3600_000).toISOString();
    expect(checkFreshness(old, 60).warning).toMatch(/outdated/);
    expect(checkFreshness(new Date().toISOString(), 60).warning).toBeNull();
  });
});

describe("contradiction false positives", () => {
  it("does not flag different values from the same source", () => {
    const same = [
      { fact: "chest pain", source: "user_message", key: "symptom", value: "chest pain" },
      { fact: "sweating", source: "user_message", key: "symptom", value: "sweating" },
    ];
    expect(findContradictions(same)).toHaveLength(0);
  });
  it("still flags the same key with different values across sources", () => {
    const diff = [
      { fact: "BP 120/80", source: "a.pdf", key: "bp", value: "120/80" },
      { fact: "BP 150/95", source: "user_message", key: "bp", value: "150/95" },
    ];
    expect(findContradictions(diff)).toHaveLength(1);
  });
});
