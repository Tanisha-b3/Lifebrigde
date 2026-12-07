import { describe, expect, it } from "vitest";
import { getGeminiUsageMetrics, recordGeminiUsage } from "../../apps/backend/src/services/gemini.service";

describe("Gemini usageMetadata token telemetry", () => {
  it("accumulates prompt, output, and total tokens safely", () => {
    const before = getGeminiUsageMetrics();
    recordGeminiUsage({
      promptTokenCount: 120,
      candidatesTokenCount: 45,
      totalTokenCount: 165,
    });
    const after = getGeminiUsageMetrics();
    expect(after.calls).toBe(before.calls + 1);
    expect(after.promptTokens).toBe(before.promptTokens + 120);
    expect(after.outputTokens).toBe(before.outputTokens + 45);
    expect(after.totalTokens).toBe(before.totalTokens + 165);
    expect(after.lastUpdatedAt).not.toBeNull();
  });

  it("ignores undefined usageMetadata without incrementing counters", () => {
    const before = getGeminiUsageMetrics();
    recordGeminiUsage(undefined);
    const after = getGeminiUsageMetrics();
    expect(after).toEqual(before);
  });
});
