#!/usr/bin/env node
/**
 * `pnpm build:pages`: the static export for GitHub Pages (https://<user>.github.io/astitva/).
 *
 * Runs `next build` with STATIC_EXPORT=1 (next.config.ts: output "export", basePath /astitva,
 * trailingSlash, unoptimized images, no Cache Components, no headers/proxy/Route Handlers), then
 * finishes out/ for Pages: `.nojekyll` (so Jekyll does not drop the `_next/` folder) and `404.html`
 * (Pages serves it for any missing path), without the internal /lab prototype. PAGES_BASE_PATH overrides the base path ("" for a custom
 * root domain). The normal `pnpm build` is unaffected.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "out");

rmSync(out, { recursive: true, force: true });

const result = spawnSync("pnpm", ["exec", "next", "build"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, STATIC_EXPORT: "1" },
});
if (result.status !== 0) process.exit(result.status ?? 1);

if (!existsSync(path.join(out, "index.html"))) {
  console.error("build:pages: out/index.html is missing; the export did not run.");
  process.exit(1);
}

// The internal /lab prototype is not part of the public site: its pages are not exported (page.lab.tsx, see
// next.config.ts), and its demonstration assets in public/lab, which the export copies as-is, are removed here.
rmSync(path.join(out, "lab"), { recursive: true, force: true });

writeFileSync(path.join(out, ".nojekyll"), "");

const notFound = path.join(out, "404.html");
if (!existsSync(notFound)) {
  const nested = path.join(out, "404", "index.html");
  if (!existsSync(nested)) {
    console.error("build:pages: no 404 page was exported.");
    process.exit(1);
  }
  copyFileSync(nested, notFound);
}

const base = process.env["PAGES_BASE_PATH"] ?? "/astitva";
console.log(`\nbuild:pages: out/ is ready for GitHub Pages (base path "${base}", with .nojekyll and 404.html).`);
