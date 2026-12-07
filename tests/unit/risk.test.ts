import { describe, expect, it } from "vitest";
import { assessRisk } from "../../apps/backend/src/services/risk.service";
import { immediateGuidance } from "@lifebridge/shared";

describe("risk assessment", () => {
  it("flags chest pain with sweating as urgent and requiring review", () => {
    const r = assessRisk({ symptoms: ["chest pain", "excessive sweating"] });
    expect(r.priority).toBe("urgent");
    expect(r.requiresMedicalReview).toBe(true);
  });
  it("never invents a diagnosis", () => {
    expect(assessRisk({ symptoms: ["chest pain"] }).diagnosis).toBeNull();
  });
  it("understands Hinglish and Devanagari", () => {
    expect(assessRisk({ text: "Papa ko chest mein dard ho raha hai, bahut pasina" }).priority).toBe("urgent");
    expect(assessRisk({ text: "उनके सीने में दर्द है" }).priority).toBe("urgent");
  });
  it("treats trapped-by-flood as urgent", () => {
    expect(assessRisk({ text: "Flood water rising, we are trapped on the roof" }).priority).toBe("urgent");
  });
  it("keeps harmless input routine", () => {
    expect(assessRisk({ text: "I need a refill reminder for vitamins" }).priority).toBe("routine");
  });

  describe("flood and rescue (LB-30B63017 regression)", () => {
    const velachery =
      "Water level has risen to 4 feet on the ground floor of our apartment block. Three elderly residents and one infant are stranded on the second floor without power. Need evacuation boat.";

    it("treats stranded vulnerable residents with a rescue request as urgent", () => {
      const r = assessRisk({ text: velachery });
      expect(r.priority).toBe("urgent");
      expect(r.matchedRules).toEqual(
        expect.arrayContaining(["flood_hazard", "water_level_reported", "stranded_people", "rescue_requested", "vulnerable_people"]),
      );
    });
    it("escalates on rising water plus vulnerable people even without a rescue request", () => {
      expect(assessRisk({ text: "Water has entered the house, my elderly father is upstairs" }).priority).toBe("urgent");
    });
    it("does not need the word flood", () => {
      expect(assessRisk({ text: "Four feet of water on our ground floor, children stuck upstairs" }).priority).toBe("urgent");
    });
    it("understands Hinglish and Devanagari rescue phrases", () => {
      expect(assessRisk({ text: "Ghar mein paani bhar gaya, bujurg phas gaye hain, naav chahiye" }).priority).toBe("urgent");
      expect(assessRisk({ text: "घर में पानी भर गया है, बच्चा फंसा है, नाव चाहिए" }).priority).toBe("urgent");
    });
    it("is decided by the reported situation only, so verification status cannot lower it", () => {
      // assessRisk takes no verification input; the same text always yields the same priority.
      expect(assessRisk({ text: velachery }).priority).toBe(assessRisk({ text: velachery }).priority);
      expect(assessRisk({ symptoms: [], text: velachery }).priority).toBe("urgent");
    });
    it("does not escalate routine mentions of vulnerable people", () => {
      expect(assessRisk({ text: "Remind my elderly mother to refill vitamins" }).priority).toBe("routine");
    });
    it("uses disaster guidance, never medical symptom wording", () => {
      const r = assessRisk({ text: velachery });
      const steps = immediateGuidance(r.priority, "en", { matchedRules: r.matchedRules }).join(" ");
      expect(steps).toMatch(/rescue/i);
      expect(steps).toMatch(/floodwater/i);
      expect(steps).toMatch(/electrical/i);
      expect(steps).not.toMatch(/symptom|if things get worse|the person alone/i);
    });
    it("provides Hindi disaster guidance", () => {
      const steps = immediateGuidance("urgent", "hi", { domain: "disaster" }).join(" ");
      expect(steps).toMatch(/बचाव/);
      expect(steps).not.toMatch(/लक्षण/);
    });
    it("keeps medical guidance for medical incidents", () => {
      expect(immediateGuidance("urgent", "en", { domain: "medical" })[0]).toBe("Call 112 now.");
    });

    it("escalates word-number water depth with stranded elderly/infant without electricity to urgent", () => {
      const res = assessRisk({
        text: "four feet of water, three elderly residents and one infant stranded without electricity",
      });
      expect(res.priority).toBe("urgent");
      expect(res.matchedRules).toContain("water_level_reported");
    });
  });
});
