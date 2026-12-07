import { describe, expect, it } from "vitest";
import { assessRisk } from "@lifebridge/shared";
import { TRIAGE_CASES } from "./dataset";

describe("labeled triage evaluation", () => {
  for (const c of TRIAGE_CASES) {
    it(`${c.id} -> ${c.expected}`, () => {
      expect(assessRisk({ text: c.text }).priority).toBe(c.expected);
    });
  }
  it("never under-triages urgent cases (safety-critical recall = 100%)", () => {
    const urgent = TRIAGE_CASES.filter((c) => c.expected === "urgent");
    const missed = urgent.filter((c) => assessRisk({ text: c.text }).priority !== "urgent");
    expect(missed).toEqual([]);
  });
});
