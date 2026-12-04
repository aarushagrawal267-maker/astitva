import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkBuild, chunkFile, routeFromEntry } from "./check-bundles.mjs";

// A synthetic build in the shape Next.js 16 (Turbopack) writes: one
// page_client-reference-manifest.js per route plus build-manifest.json.
let dir: string | null = null;

function writeRoute(dist: string, entry: string, chunks: string[], clientModules: Record<string, string[]> = {}) {
  const file = path.join(dist, "server/app", entry.replace(/\/page$/, ""), "page_client-reference-manifest.js");
  mkdirSync(path.dirname(file), { recursive: true });
  const m = {
    moduleLoading: { prefix: "" },
    clientModules: Object.fromEntries(
      Object.entries(clientModules).map(([k, v]) => [k, { id: 1, name: "*", chunks: v, async: false }]),
    ),
    entryJSFiles: { [`[project]/src/app${entry}`]: chunks },
  };
  writeFileSync(
    file,
    `(() => { const m = ${JSON.stringify(m)};\n(globalThis.__RSC_MANIFEST ??= {})[${JSON.stringify(entry)}] = m; })();\n`,
  );
}

function makeBuild(chunks: Record<string, string>) {
  dir = mkdtempSync(path.join(os.tmpdir(), "check-bundles-"));
  const dist = path.join(dir, ".next");
  mkdirSync(path.join(dist, "static/chunks"), { recursive: true });
  for (const [name, text] of Object.entries(chunks)) writeFileSync(path.join(dist, "static/chunks", name), text);
  writeFileSync(path.join(dist, "build-manifest.json"), JSON.stringify({ rootMainFiles: ["static/chunks/main.js"] }));
  return dist;
}

afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

describe("helpers", () => {
  it("strips route groups and the page segment", () => {
    expect(routeFromEntry("/(site)/page")).toBe("/");
    expect(routeFromEntry("/(shop)/bag/page")).toBe("/bag");
    expect(routeFromEntry("/(site)/piece/[slug]/page")).toBe("/piece/[slug]");
  });
  it("maps manifest chunk references to dist-relative files", () => {
    expect(chunkFile("/_next/static/chunks/abc.js")).toBe("static/chunks/abc.js");
    expect(chunkFile("static/chunks/abc.js?dpl=1")).toBe("static/chunks/abc.js");
    expect(chunkFile("server/chunks/ssr/x.js")).toBeNull();
  });
});

describe("checkBuild", () => {
  it("passes when Home and (shop) load no banned libraries, and allows 3D on /viewing-room", () => {
    const dist = makeBuild({
      "main.js": "/* react */",
      "home.js": "console.log('home')",
      "room.js": "window.__THREE__='187';throw Error('R3F: x')",
    });
    writeRoute(dist, "/(site)/page", ["static/chunks/home.js"]);
    writeRoute(dist, "/(shop)/bag/page", ["static/chunks/home.js"]);
    writeRoute(dist, "/(site)/viewing-room/page", ["static/chunks/room.js"]);
    const result = checkBuild(dist);
    expect(result.status).toBe("pass");
    expect(result.violations).toEqual([]);
  });

  it("fails when Motion reaches a (shop) route through a client component", () => {
    const dist = makeBuild({ "main.js": "", "fade.js": 'e.setAttribute("data-framer-appear-id",x)' });
    writeRoute(dist, "/(site)/page", []);
    writeRoute(dist, "/(shop)/bag/page", [], { "[project]/src/components/fade.tsx": ["/_next/static/chunks/fade.js"] });
    const result = checkBuild(dist);
    expect(result.status).toBe("fail");
    expect(result.violations).toMatchObject([{ route: "/bag", library: "motion" }]);
  });

  it("fails when three.js is in the shared root chunks", () => {
    const dist = makeBuild({ "main.js": "window.__THREE__=r" });
    writeRoute(dist, "/(site)/page", []);
    const result = checkBuild(dist);
    expect(result.status).toBe("fail");
    expect(result.violations[0]?.where).toContain("shared by every route");
  });

  it("skips with a warning when the build layout is unknown", () => {
    const dist = makeBuild({});
    const result = checkBuild(dist);
    expect(result.status).toBe("skipped");
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("reports a missing build directory", () => {
    expect(checkBuild(path.join(os.tmpdir(), "does-not-exist-astitva")).status).toBe("missing");
  });
});
