#!/usr/bin/env node
// Post-deploy smoke checks (spec §20.3 steps 3 and 4).
// Usage: SMOKE_BASE_URL=https://... node scripts/smoke.mjs
//   SMOKE_PATHS             comma-separated paths expected to answer 2xx/3xx
//                           (default "/"; add routes as phases ship them, e.g.
//                           "/,/verify,/admin/login")
//   VERCEL_AUTOMATION_BYPASS_SECRET  sent as x-vercel-protection-bypass for
//                           protected preview and staging deployments
// Checks: each path answers below 400; an unknown path answers 404; the home
// response carries the security headers set in Phase 1 (§17).
// Exit codes: 0 ok, 1 failures, 2 usage error.

const base = process.env["SMOKE_BASE_URL"];
if (!base) {
  console.error("smoke: set SMOKE_BASE_URL");
  process.exit(2);
}
const paths = (process.env["SMOKE_PATHS"] ?? "/").split(",").map((p) => p.trim()).filter(Boolean);
const headers = {};
if (process.env["VERCEL_AUTOMATION_BYPASS_SECRET"]) {
  headers["x-vercel-protection-bypass"] = process.env["VERCEL_AUTOMATION_BYPASS_SECRET"];
}
const REQUIRED_HEADERS = ["content-security-policy", "strict-transport-security", "x-content-type-options", "referrer-policy"];

const failures = [];
async function get(path) {
  const url = new URL(path, base);
  const res = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(20000) });
  return res;
}

for (const p of paths) {
  try {
    const res = await get(p);
    console.log(`${res.status} ${p}`);
    if (res.status >= 400) failures.push(`${p} answered ${res.status}`);
    if (p === "/") {
      const missing = REQUIRED_HEADERS.filter((h) => !res.headers.has(h));
      if (missing.length > 0) failures.push(`/ is missing security headers: ${missing.join(", ")}`);
    }
  } catch (err) {
    failures.push(`${p}: ${String(err)}`);
  }
}
try {
  const res = await get(`/smoke-check-missing-${Date.now()}`);
  console.log(`${res.status} (unknown path)`);
  if (res.status !== 404) failures.push(`unknown path answered ${res.status}, expected 404`);
} catch (err) {
  failures.push(`unknown path: ${String(err)}`);
}

if (failures.length > 0) {
  console.error("smoke: FAILED");
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log("smoke: OK");
