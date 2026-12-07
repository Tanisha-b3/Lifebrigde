import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { T } from "../../apps/frontend/src/i18n";

const ROOT = path.resolve(__dirname, "../..");

describe("Accessibility & localization parity (WCAG 2.2 AA)", () => {
  it("maintains 100% key parity between English and Hindi dictionaries", () => {
    const enKeys = Object.keys(T.en).sort();
    const hiKeys = Object.keys(T.hi).sort();
    expect(hiKeys).toEqual(enKeys);

    expect(Object.keys(T.hi.nav).sort()).toEqual(Object.keys(T.en.nav).sort());
    expect(T.hi.stages.length).toBe(T.en.stages.length);
  });

  it("defines focus-visible, skip-link, high-contrast, font-scale, and reduced-motion rules in styles.css", () => {
    const css = fs.readFileSync(path.join(ROOT, "apps/frontend/src/styles.css"), "utf8");
    expect(css).toContain(":focus-visible");
    expect(css).toContain(".skip-link");
    expect(css).toContain("html.hc");
    expect(css).toContain("--lb-font-scale");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain(".reduce-motion");
  });

  it("renders skip-link to #main-content in AppShell and unauthenticated SimplifiedEmergencyMode in App.tsx", () => {
    const shell = fs.readFileSync(path.join(ROOT, "apps/frontend/src/components/AppShell.tsx"), "utf8");
    expect(shell).toContain("skip-link");
    expect(shell).toContain('href="#main-content"');
    expect(shell).toContain('id="main-content"');

    const app = fs.readFileSync(path.join(ROOT, "apps/frontend/src/App.tsx"), "utf8");
    const simpleIdx = app.indexOf("if (simplifiedMode)");
    const authIdx = app.indexOf("if (!authUser)");
    expect(simpleIdx).toBeGreaterThan(-1);
    expect(authIdx).toBeGreaterThan(-1);
    expect(simpleIdx).toBeLessThan(authIdx);
  });
});
