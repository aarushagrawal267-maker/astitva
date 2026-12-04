#!/usr/bin/env node
// Bundle placement guard (spec §6.8, §6.9, §19.4 item 7).
//
// After `next build`, checks the JavaScript a route loads up front (its
// first-load client chunks) for libraries that must not be there:
//
//   Home ("/"), every (shop) route and /verify*:  no three.js, no React Three
//     Fiber, no model-viewer, no Motion.
//   Every other route except /viewing-room and /lab/*:  no three.js, no React
//     Three Fiber, no model-viewer (3D loads lazily, on intent, §6.9).
//
// Lazily loaded chunks (next/dynamic, import()) are not first-load and are
// allowed: that is how the piece-page viewer is meant to load.
//
// How it reads the build (Next.js 16, Turbopack or webpack):
//   .next/server/app/**/page_client-reference-manifest.js
//     sets globalThis.__RSC_MANIFEST[<route entry>] with
//       entryJSFiles  {entry: chunk[]}  JS for the route's layouts and page
//       clientModules {module: {chunks}} client components the route renders
//   .next/build-manifest.json  rootMainFiles: chunks shared by every route
// Production chunks are minified and carry no module paths, so libraries are
// recognised by string literals that survive minification (FINGERPRINTS).
// Module paths in clientModules keys are checked as well.
//
// If the build output does not have this structure, the script warns and
// exits 0 rather than fail on a layout it does not understand.
//
// Usage: node scripts/check-bundles.mjs [--dir .next] [--json]
// Exit codes: 0 pass or skipped, 1 violations, 2 no build output.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

/** Libraries and how to recognise them. */
export const LIBRARIES = {
  three: {
    label: "three.js",
    fingerprints: [/__THREE__/],
    modulePath: /\/node_modules\/three\//,
  },
  r3f: {
    label: "@react-three/*",
    fingerprints: [/R3F: /, /\[R3F\]/],
    modulePath: /\/node_modules\/@react-three\//,
  },
  modelViewer: {
    label: "@google/model-viewer",
    fingerprints: [/model-viewer-debug-mode/, /minimumRenderScale has been clamped/],
    modulePath: /\/node_modules\/@google\/model-viewer\//,
  },
  motion: {
    label: "motion",
    fingerprints: [/data-framer-appear-id/, /layout-animation-start/, /transformPerspective/],
    modulePath: /\/node_modules\/(motion|framer-motion|motion-dom)\//,
  },
};

const ALL = /** @type {(keyof typeof LIBRARIES)[]} */ (Object.keys(LIBRARIES));
const THREE_D = /** @type {(keyof typeof LIBRARIES)[]} */ (["three", "r3f", "modelViewer"]);

/**
 * Route rules, first match wins. `route` is the URL path with route groups
 * removed ("/(shop)/bag/page" -> "/bag"); `entry` keeps the groups.
 * @type {{ name: string; test: (r: { route: string; entry: string }) => boolean; banned: (keyof typeof LIBRARIES)[] }[]}
 */
export const RULES = [
  { name: "home", test: ({ route }) => route === "/", banned: ALL },
  { name: "(shop)", test: ({ entry }) => entry.includes("/(shop)/"), banned: ALL },
  { name: "verify", test: ({ route }) => route === "/verify" || route.startsWith("/verify/"), banned: ALL },
  {
    name: "3D allowed",
    test: ({ route }) => route.startsWith("/viewing-room") || route.startsWith("/lab"),
    banned: [],
  },
  { name: "other routes", test: () => true, banned: THREE_D },
];

/** "/(site)/piece/[slug]/page" -> "/piece/[slug]" */
export function routeFromEntry(entry) {
  const parts = entry
    .split("/")
    .filter((p) => p !== "" && !(p.startsWith("(") && p.endsWith(")")) && !p.startsWith("@"));
  if (parts.at(-1) === "page" || parts.at(-1) === "route") parts.pop();
  return "/" + parts.join("/");
}

/** Map a manifest chunk reference to a file path relative to the dist dir. */
export function chunkFile(ref) {
  const clean = String(ref).split("?")[0] ?? "";
  const i = clean.indexOf("static/");
  if (i === -1) return null; // server chunk or unknown
  try {
    return decodeURIComponent(clean.slice(i));
  } catch {
    return clean.slice(i);
  }
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith("_client-reference-manifest.js")) out.push(full);
  }
  return out;
}

/** Evaluate a client reference manifest file and return its entries. */
export function loadManifest(file) {
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(readFileSync(file, "utf8"), sandbox, { timeout: 5000, filename: file });
  const manifests = /** @type {Record<string, any>} */ (sandbox.__RSC_MANIFEST ?? {});
  return Object.entries(manifests);
}

/**
 * Check a build directory. Returns { status, violations, routes, warnings }.
 * status: "pass" | "fail" | "skipped" | "missing"
 */
export function checkBuild(distDir) {
  const warnings = [];
  if (!existsSync(distDir)) return { status: "missing", violations: [], routes: [], warnings };

  const appDir = path.join(distDir, "server", "app");
  const manifestFiles = existsSync(appDir) ? walk(appDir) : [];
  if (manifestFiles.length === 0) {
    warnings.push(`No *_client-reference-manifest.js files under ${appDir}; unknown build layout.`);
    return { status: "skipped", violations: [], routes: [], warnings };
  }

  let shared = [];
  const buildManifestPath = path.join(distDir, "build-manifest.json");
  if (existsSync(buildManifestPath)) {
    try {
      const bm = JSON.parse(readFileSync(buildManifestPath, "utf8"));
      shared = [...(bm.rootMainFiles ?? []), ...(bm.polyfillFiles ?? [])];
    } catch (err) {
      warnings.push(`Could not parse build-manifest.json: ${String(err)}`);
    }
  } else {
    warnings.push("build-manifest.json not found; shared root chunks are not checked.");
  }
  const sharedFiles = new Set(shared.map(chunkFile).filter(Boolean));

  const contentCache = new Map();
  const read = (rel) => {
    if (!contentCache.has(rel)) {
      const full = path.join(distDir, rel);
      contentCache.set(rel, existsSync(full) ? readFileSync(full, "utf8") : null);
    }
    return contentCache.get(rel);
  };

  const violations = [];
  const routes = [];
  let parsed = 0;

  for (const file of manifestFiles) {
    let entries;
    try {
      entries = loadManifest(file);
    } catch (err) {
      warnings.push(`Could not evaluate ${path.relative(distDir, file)}: ${String(err)}`);
      continue;
    }
    for (const [entry, manifest] of entries) {
      if (!manifest || typeof manifest !== "object" || !manifest.clientModules) {
        warnings.push(`Unexpected manifest shape for ${entry}; skipped.`);
        continue;
      }
      parsed++;
      const route = routeFromEntry(entry);
      const rule = RULES.find((r) => r.test({ route, entry }));
      routes.push({ entry, route, rule: rule?.name ?? "none" });
      if (!rule || rule.banned.length === 0) continue;

      const chunks = new Set(sharedFiles);
      for (const list of Object.values(manifest.entryJSFiles ?? {})) {
        for (const ref of list ?? []) {
          const f = chunkFile(ref);
          if (f) chunks.add(f);
        }
      }
      for (const [modulePath, node] of Object.entries(manifest.clientModules)) {
        for (const lib of rule.banned) {
          if (LIBRARIES[lib].modulePath.test(modulePath)) {
            violations.push({ entry, route, rule: rule.name, library: LIBRARIES[lib].label, where: modulePath });
          }
        }
        for (const ref of node?.chunks ?? []) {
          const f = chunkFile(ref);
          if (f) chunks.add(f);
        }
      }

      for (const chunk of chunks) {
        const text = read(chunk);
        if (text === null) {
          warnings.push(`Chunk ${chunk} listed for ${entry} was not found on disk.`);
          continue;
        }
        for (const lib of rule.banned) {
          if (LIBRARIES[lib].fingerprints.some((re) => re.test(text))) {
            violations.push({
              entry,
              route,
              rule: rule.name,
              library: LIBRARIES[lib].label,
              where: sharedFiles.has(chunk) ? `${chunk} (shared by every route)` : chunk,
            });
          }
        }
      }
    }
  }

  if (parsed === 0) {
    warnings.push("No client reference manifest could be read; unknown build layout.");
    return { status: "skipped", violations, routes, warnings };
  }
  if (!routes.some((r) => r.route === "/")) warnings.push('No Home route ("/") found in the build.');
  return { status: violations.length > 0 ? "fail" : "pass", violations, routes, warnings };
}

function main(argv) {
  const dirIdx = argv.indexOf("--dir");
  const distDir = path.resolve(dirIdx !== -1 && argv[dirIdx + 1] ? argv[dirIdx + 1] : ".next");
  const result = checkBuild(distDir);

  if (argv.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const w of result.warnings) console.warn(`warning: ${w}`);
    if (result.status === "missing") {
      console.error(`check-bundles: ${distDir} does not exist. Run \`pnpm build\` first.`);
    } else if (result.status === "skipped") {
      console.warn("check-bundles: SKIPPED (build layout not recognised). Update scripts/check-bundles.mjs.");
    } else {
      const checked = result.routes.filter((r) => r.rule !== "3D allowed");
      console.log(`check-bundles: ${checked.length} route(s) checked.`);
      for (const r of result.routes) console.log(`  ${r.route.padEnd(32)} ${r.rule}`);
      if (result.violations.length > 0) {
        console.error("\ncheck-bundles: FAILED. First-load JavaScript includes banned libraries:");
        for (const v of result.violations) console.error(`  ${v.route} [${v.rule}]: ${v.library} in ${v.where}`);
        console.error("\nLoad these lazily (next/dynamic or import() on intent), see docs/engineering.md.");
      } else {
        console.log("check-bundles: OK");
      }
    }
  }
  if (result.status === "missing") return 2;
  return result.status === "fail" ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
