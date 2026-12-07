import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assessRisk, immediateGuidance } from "../../packages/shared/src/risk";

const ROOT = path.resolve(__dirname, "../..");

describe("Performance & bundle-size budgets", () => {
  it("runs deterministic risk triage and immediate guidance synchronously under 150ms for 100 calls", () => {
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      const r = assessRisk({
        text: "Four feet of water, three elderly residents and one infant stranded without electricity",
      });
      const steps = immediateGuidance(r.priority, "en", { matchedRules: r.matchedRules });
      expect(r.priority).toBe("urgent");
      expect(steps.length).toBeGreaterThan(0);
    }
    const elapsedMs = performance.now() - start;
    expect(elapsedMs).toBeLessThan(150);
  });

  it("keeps the initial frontend index JS bundle under 250 kB after code-splitting", () => {
    const assetsDir = path.join(ROOT, "apps/frontend/dist/assets");
    if (!fs.existsSync(assetsDir)) return;
    const indexChunks = fs
      .readdirSync(assetsDir)
      .filter((f) => /^index-.*\.js$/.test(f));
    expect(indexChunks.length).toBeGreaterThan(0);
    for (const file of indexChunks) {
      const sizeKb = fs.statSync(path.join(assetsDir, file)).size / 1024;
      expect(sizeKb).toBeLessThan(250);
    }
  });
});
