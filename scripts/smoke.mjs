#!/usr/bin/env node
// Post-deploy smoke checks (spec §20.3 steps 3, 4 and 7).
// Usage: SMOKE_BASE_URL=https://... node scripts/smoke.mjs
//
//   SMOKE_PATHS          comma-separated paths that must answer below 400
//                        (default: home, collections, verify, bag, admin login,
//                        Viewing Room and the certificate keys)
//   SMOKE_PIECE_PATH     a published piece page, e.g. /piece/<slug> (optional;
//                        also checked for zero 3D requests before intent)
//   SMOKE_WEBHOOK_PATHS  webhook endpoints, e.g. /api/webhooks/razorpay. An
//                        unsigned POST must be rejected with 400, 401 or 403:
//                        that proves the endpoint is up and verifies signatures.
//   SMOKE_ASSET_URLS     published GLB / USDZ URLs on the media CDN (release
//                        only): 200, correct Content-Type, Cache-Control, CORS.
//   VERCEL_AUTOMATION_BYPASS_SECRET  sent as x-vercel-protection-bypass for
//                        protected preview and staging deployments
//
// Also: an unknown path answers 404; the home response carries the §17
// security headers; the certificate keys answer JSON with CORS "*" (§9).
// Exit codes: 0 ok, 1 failures, 2 usage error.

const base = process.env["SMOKE_BASE_URL"];
if (!base) {
  console.error("smoke: set SMOKE_BASE_URL");
  process.exit(2);
}
const list = (name, fallback = "") =>
  (process.env[name] ?? fallback)
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

const KEYS_PATH = "/.well-known/astitva-certificate-keys.json";
const paths = list("SMOKE_PATHS", `/,/collections,/verify,/bag,/admin/login,/viewing-room,${KEYS_PATH}`);
const piecePath = process.env["SMOKE_PIECE_PATH"];
if (piecePath) paths.push(piecePath);
const webhookPaths = list("SMOKE_WEBHOOK_PATHS");
const assetUrls = list("SMOKE_ASSET_URLS");

const headers = {};
if (process.env["VERCEL_AUTOMATION_BYPASS_SECRET"]) {
  headers["x-vercel-protection-bypass"] = process.env["VERCEL_AUTOMATION_BYPASS_SECRET"];
}
const REQUIRED_HEADERS = [
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
];
const THREE_D_IN_HTML =
  /\.(glb|gltf|usdz|ktx2)(\?|"|')|model-viewer\.min\.js|draco_decoder|basis_transcoder/i;

const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};

async function request(pathOrUrl, init = {}) {
  const url = new URL(pathOrUrl, base);
  const sameOrigin = url.origin === new URL(base).origin;
  return fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
    ...init,
    headers: { ...(sameOrigin ? headers : {}), ...(init.headers ?? {}) },
  });
}

async function step(label, fn) {
  try {
    await fn();
  } catch (err) {
    failures.push(`${label}: ${String(err)}`);
  }
}

for (const p of paths) {
  await step(p, async () => {
    const res = await request(p);
    console.log(`${res.status} GET ${p}`);
    check(res.status < 400, `${p} answered ${res.status}`);
    if (p === "/") {
      const missing = REQUIRED_HEADERS.filter((h) => !res.headers.has(h));
      check(missing.length === 0, `/ is missing security headers: ${missing.join(", ")}`);
    }
    if (p === KEYS_PATH && res.status === 200) {
      check(
        res.headers.get("access-control-allow-origin") === "*",
        `${KEYS_PATH} must send Access-Control-Allow-Origin: *`,
      );
      const body = await res.json();
      check(Array.isArray(body?.keys) && body.keys.length > 0, `${KEYS_PATH} lists no keys`);
    }
    if (p === piecePath && res.status === 200) {
      // §20.3 item 7: a piece page makes no 3D requests before intent.
      check(!THREE_D_IN_HTML.test(await res.text()), `${p} references 3D files before intent`);
    }
  });
}

await step("unknown path", async () => {
  const res = await request(`/smoke-check-missing-${Date.now()}`);
  console.log(`${res.status} GET (unknown path)`);
  check(res.status === 404, `unknown path answered ${res.status}, expected 404`);
});

for (const p of webhookPaths) {
  await step(p, async () => {
    const res = await request(p, {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
    });
    console.log(`${res.status} POST ${p} (unsigned)`);
    check(
      [400, 401, 403].includes(res.status),
      `${p} answered ${res.status} to an unsigned POST; expected 400, 401 or 403`,
    );
  });
}

const ASSET_TYPES = { glb: "model/gltf-binary", usdz: "model/vnd.usdz+zip" };
for (const u of assetUrls) {
  await step(u, async () => {
    const res = await request(u, { method: "GET", headers: { origin: new URL(base).origin } });
    console.log(`${res.status} GET ${u}`);
    check(res.status === 200, `${u} answered ${res.status}`);
    const ext = /** @type {keyof typeof ASSET_TYPES} */ (
      new URL(u).pathname.split(".").pop()?.toLowerCase() ?? ""
    );
    const expected = ASSET_TYPES[ext];
    if (expected)
      check(
        (res.headers.get("content-type") ?? "").startsWith(expected),
        `${u}: Content-Type is not ${expected}`,
      );
    check(res.headers.has("cache-control"), `${u}: no Cache-Control`);
    check(res.headers.has("access-control-allow-origin"), `${u}: no CORS header`);
    await res.body?.cancel();
  });
}

if (failures.length > 0) {
  console.error("smoke: FAILED");
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log("smoke: OK");
