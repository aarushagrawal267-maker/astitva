#!/usr/bin/env node
// Licence check for production dependencies (spec §19.4 item 4).
// Reads `pnpm licenses list --prod --json` and
//   fails on strong copyleft or non-open licences (GPL, AGPL, SSPL, BUSL);
//   warns on licences that need a human look (weak copyleft, source-available,
//   unknown), which are acceptable for how we use them today (for example
//   sharp's LGPL libvips binaries are dynamically linked, not modified).
// Usage: node scripts/check-licenses.mjs   Exit codes: 0 ok, 1 denied, 2 error.

import { execFileSync } from "node:child_process";

const DENY = [/\bAGPL/i, /(^|[^L])GPL/i, /\bSSPL/i, /\bBUSL/i, /\bCommons-Clause/i];
const ALLOW = [
  /^MIT$/i,
  /^ISC$/i,
  /^0BSD$/i,
  /^BSD-[23]-Clause$/i,
  /^Apache-2\.0$/i,
  /^BlueOak-1\.0\.0$/i,
  /^Unlicense$/i,
  /^CC0-1\.0$/i,
  /^Python-2\.0$/i,
  /^Zlib$/i,
  /^WTFPL$/i,
];

/** Classify an SPDX expression: "allow" | "review" | "deny". */
export function classify(expr) {
  const text = String(expr ?? "").trim();
  if (!text || /unknown|unlicensed/i.test(text)) return "review";
  // "A OR B": acceptable if any alternative is allowed.
  const alternatives = text.replace(/^\(|\)$/g, "").split(/\s+OR\s+/i);
  if (
    alternatives.some((alt) =>
      alt.split(/\s+AND\s+/i).every((p) => ALLOW.some((re) => re.test(p.replace(/[()]/g, "").trim()))),
    )
  ) {
    return "allow";
  }
  if (DENY.some((re) => re.test(text))) return "deny";
  return "review";
}

function main() {
  let json;
  try {
    json = JSON.parse(
      execFileSync("pnpm", ["licenses", "list", "--prod", "--json"], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      }),
    );
  } catch (err) {
    console.error(`check-licenses: could not run pnpm licenses: ${String(err)}`);
    return 2;
  }
  const denied = [];
  const review = [];
  for (const [license, pkgs] of Object.entries(json)) {
    const verdict = classify(license);
    if (verdict === "allow") continue;
    const names = pkgs.map((p) => `${p.name}@${(p.versions ?? []).join("|")}`);
    (verdict === "deny" ? denied : review).push(`${license}: ${names.join(", ")}`);
  }
  for (const r of review) console.warn(`review: ${r}`);
  if (denied.length > 0) {
    console.error("check-licenses: FAILED. Licences not allowed in production dependencies:");
    for (const d of denied) console.error(`  ${d}`);
    return 1;
  }
  console.log(`check-licenses: OK (${review.length} licence group(s) flagged for review)`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = main();
