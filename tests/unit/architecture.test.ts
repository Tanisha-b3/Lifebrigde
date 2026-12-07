import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");

function collectTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      results.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) {
      results.push(full);
    }
  }
  return results;
}

function resolveLocalImport(fromFile: string, spec: string): string | null {
  if (!spec.startsWith(".")) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return path.normalize(c);
  }
  return null;
}

function findCycles(dirs: string[]): string[][] {
  const files = dirs.flatMap(collectTsFiles).map((f) => path.normalize(f));
  const fileSet = new Set(files);
  const adj = new Map<string, string[]>();

  const importRe = /(?:import|export)\s+(?:type\s+)?(?:[^"']*from\s+)?["']([^"']+)["']/g;
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    const deps: string[] = [];
    for (const match of src.matchAll(importRe)) {
      const spec = match[1];
      if (!spec) continue;
      const target = resolveLocalImport(file, spec);
      if (target && fileSet.has(target)) deps.push(target);
    }
    adj.set(file, deps);
  }

  const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const stack: string[] = [];
  const cycles: string[][] = [];

  function dfs(node: string) {
    state.set(node, 1);
    stack.push(node);
    for (const next of adj.get(node) ?? []) {
      const s = state.get(next) ?? 0;
      if (s === 1) {
        const idx = stack.indexOf(next);
        cycles.push(stack.slice(idx).map((p) => path.relative(ROOT, p)));
      } else if (s === 0) {
        dfs(next);
      }
    }
    stack.pop();
    state.set(node, 2);
  }

  for (const f of files) {
    if ((state.get(f) ?? 0) === 0) dfs(f);
  }
  return cycles;
}

describe("Architecture & circular dependency checks", () => {
  it("has zero circular dependencies in packages/shared/src", () => {
    expect(findCycles([path.join(ROOT, "packages/shared/src")])).toEqual([]);
  });

  it("has zero circular dependencies in apps/backend/src", () => {
    expect(findCycles([path.join(ROOT, "apps/backend/src")])).toEqual([]);
  });

  it("has zero circular dependencies in apps/frontend/src", () => {
    expect(findCycles([path.join(ROOT, "apps/frontend/src")])).toEqual([]);
  });

  it("has zero unreferenced source files in apps/backend/src and apps/frontend/src", () => {
    const entrypoints = new Set(["server.ts", "vercel-handler.ts", "main.tsx"]);
    const targets = [
      ...collectTsFiles(path.join(ROOT, "apps/backend/src")),
      ...collectTsFiles(path.join(ROOT, "apps/frontend/src")),
    ];
    const corpus = [
      ...targets,
      ...collectTsFiles(path.join(ROOT, "tests")),
    ]
      .map((f) => fs.readFileSync(f, "utf8"))
      .join("\n");

    const unreferenced = targets
      .filter((f) => !entrypoints.has(path.basename(f)))
      .filter((f) => {
        const stem = path.basename(f).replace(/\.(ts|tsx)$/, "");
        return !corpus.includes(stem);
      })
      .map((f) => path.relative(ROOT, f));

    expect(unreferenced).toEqual([]);
  });
});
