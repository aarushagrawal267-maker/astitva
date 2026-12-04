import { describe, expect, it } from "vitest";
import { readSecurityConfig } from "./config";
import {
  buildApiCsp,
  buildDocumentCsp,
  buildMaintenanceCsp,
  generateNonce,
  nonceFromCsp,
  reportingEndpointsHeader,
} from "./csp";
import { INLINE_SCRIPT_HASHES, cspHashOf } from "./inline-scripts";
import { PREFERENCES_HEAD_SCRIPT } from "@/lib/preferences/head-script";
import { preferencesHeadScriptCspSource } from "@/lib/preferences/csp";

const base = { APP_ENV: "local", APP_URL: "http://localhost:3000", PUBLIC_MEDIA_BASE_URL: "http://localhost:3000/media" };

/** Parses "a x y; b z" into { a: ["x","y"], b: ["z"] }. */
function directives(csp: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const part of csp.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) out[name] = sources;
  }
  return out;
}

describe("buildDocumentCsp", () => {
  it("nonce mode: nonce, strict-dynamic, head-script hash, no unsafe-inline for scripts", () => {
    const nonce = generateNonce();
    const csp = buildDocumentCsp(readSecurityConfig(base), { mode: "nonce", nonce, scriptHashes: INLINE_SCRIPT_HASHES });
    const d = directives(csp);
    expect(d["script-src"]).toEqual(expect.arrayContaining([`'nonce-${nonce}'`, "'strict-dynamic'", ...INLINE_SCRIPT_HASHES]));
    expect(d["script-src"]).not.toContain("'unsafe-inline'");
    expect(d["script-src"]).not.toContain("'unsafe-eval'");
    expect(nonceFromCsp(csp)).toBe(nonce);
  });

  it("refuses nonce mode without a well-formed nonce", () => {
    const config = readSecurityConfig(base);
    expect(() => buildDocumentCsp(config, { mode: "nonce" })).toThrow();
    expect(() => buildDocumentCsp(config, { mode: "nonce", nonce: "short" })).toThrow();
    expect(() => buildDocumentCsp(config, { mode: "nonce", nonce: "abc'; script-src *; x='0123456789" })).toThrow();
  });

  it("static mode: self + unsafe-inline, no nonce or hash (they would disable unsafe-inline)", () => {
    const d = directives(buildDocumentCsp(readSecurityConfig(base), { mode: "static" }));
    expect(d["script-src"]).toEqual(expect.arrayContaining(["'self'", "'unsafe-inline'"]));
    expect(d["script-src"]?.some((s) => s.startsWith("'nonce-") || s.startsWith("'sha256-"))).toBe(false);
    expect(d["script-src"]).not.toContain("'strict-dynamic'");
  });

  it("locks down framing, objects, base URI and forms (§17.2)", () => {
    const d = directives(buildDocumentCsp(readSecurityConfig(base), { mode: "static" }));
    expect(d["frame-ancestors"]).toEqual(["'none'"]);
    expect(d["object-src"]).toEqual(["'none'"]);
    expect(d["base-uri"]).toEqual(["'none'"]);
    expect(d["form-action"]).toEqual(["'self'", "https://formsubmit.co"]);
    expect(d["default-src"]).toEqual(["'self'"]);
  });

  it("allows the 3D stack: wasm-unsafe-eval, worker blob:, blob:/data: textures (§17.2, §20.2A)", () => {
    const d = directives(buildDocumentCsp(readSecurityConfig(base), { mode: "static" }));
    expect(d["script-src"]).toContain("'wasm-unsafe-eval'");
    expect(d["worker-src"]).toEqual(["'self'", "blob:"]);
    expect(d["img-src"]).toEqual(expect.arrayContaining(["'self'", "data:", "blob:"]));
    expect(d["connect-src"]).toEqual(expect.arrayContaining(["'self'", "blob:", "data:"]));
    expect(d["connect-src"]).toContain("https://formsubmit.co");
  });

  it("adds the media CDN origin when it differs from the app origin", () => {
    const config = readSecurityConfig({ ...base, PUBLIC_MEDIA_BASE_URL: "https://media.astitva.example/" });
    const d = directives(buildDocumentCsp(config, { mode: "static" }));
    for (const name of ["img-src", "media-src", "connect-src"]) expect(d[name]).toContain("https://media.astitva.example");
  });

  it("Turnstile only when a site key is set", () => {
    const off = directives(buildDocumentCsp(readSecurityConfig(base), { mode: "static" }));
    expect(off["frame-src"]).toEqual(["'self'"]);
    const on = directives(
      buildDocumentCsp(readSecurityConfig({ ...base, NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA" }), {
        mode: "static",
      }),
    );
    expect(on["script-src"]).toContain("https://challenges.cloudflare.com");
    expect(on["frame-src"]).toContain("https://challenges.cloudflare.com");
  });

  it("payment providers only when their keys are set; the test gateway needs only 'self'", () => {
    const none = buildDocumentCsp(readSecurityConfig(base), { mode: "static" });
    expect(none).not.toMatch(/razorpay|stripe/);

    const rzp = directives(buildDocumentCsp(readSecurityConfig({ ...base, RAZORPAY_KEY_ID: "rzp_test_x" }), { mode: "static" }));
    expect(rzp["script-src"]).toContain("https://checkout.razorpay.com");
    expect(rzp["frame-src"]).toEqual(expect.arrayContaining(["https://api.razorpay.com", "https://checkout.razorpay.com"]));
    expect(rzp["connect-src"]).toContain("https://api.razorpay.com");
    expect(rzp["form-action"]).toEqual(["'self'", "https://formsubmit.co", "https://api.razorpay.com"]);

    const stripe = directives(
      buildDocumentCsp(readSecurityConfig({ ...base, STRIPE_SECRET_KEY: "sk_test_x" }), { mode: "static" }),
    );
    expect(stripe["script-src"]).toContain("https://js.stripe.com");
    expect(stripe["frame-src"]).toEqual(expect.arrayContaining(["https://js.stripe.com", "https://hooks.stripe.com"]));
    expect(stripe["connect-src"]).toContain("https://api.stripe.com");
  });

  it("Sentry: ingest in connect-src and CSP reports to the security endpoint", () => {
    const config = readSecurityConfig({ ...base, NEXT_PUBLIC_SENTRY_DSN: "https://abc123@o42.ingest.sentry.io/4507" });
    const csp = buildDocumentCsp(config, { mode: "static" });
    const d = directives(csp);
    expect(d["connect-src"]).toContain("https://o42.ingest.sentry.io");
    expect(d["report-uri"]?.[0]).toBe("https://o42.ingest.sentry.io/api/4507/security/?sentry_key=abc123&sentry_environment=local");
    expect(d["report-to"]).toEqual(["csp-endpoint"]);
    expect(reportingEndpointsHeader(config)).toBe(`csp-endpoint="${d["report-uri"]?.[0] ?? ""}"`);
    expect(reportingEndpointsHeader(readSecurityConfig(base))).toBeNull();
  });

  it("dev server adds unsafe-eval; https adds upgrade-insecure-requests; http (e2e on localhost) does not", () => {
    const dev = directives(buildDocumentCsp(readSecurityConfig({ ...base, NODE_ENV: "development" }), { mode: "static" }));
    expect(dev["script-src"]).toContain("'unsafe-eval'");
    expect(directives(buildDocumentCsp(readSecurityConfig(base), { mode: "static" }))).not.toHaveProperty(
      "upgrade-insecure-requests",
    );
    const prod = directives(
      buildDocumentCsp(readSecurityConfig({ APP_ENV: "production", APP_URL: "https://astitva.example" }), { mode: "static" }),
    );
    expect(prod).toHaveProperty("upgrade-insecure-requests");
  });

  it("same-origin framing only when asked (test payment gateway)", () => {
    const d = directives(buildDocumentCsp(readSecurityConfig(base), { mode: "static", allowSameOriginFraming: true }));
    expect(d["frame-ancestors"]).toEqual(["'self'"]);
  });
});

describe("other policies", () => {
  it("API responses load nothing", () => {
    const d = directives(buildApiCsp(readSecurityConfig(base)));
    expect(d["default-src"]).toEqual(["'none'"]);
    expect(d["frame-ancestors"]).toEqual(["'none'"]);
  });

  it("maintenance page has no scripts", () => {
    const d = directives(buildMaintenanceCsp());
    expect(d["default-src"]).toEqual(["'none'"]);
    expect(d["script-src"]).toBeUndefined();
  });
});

describe("nonces and hashes", () => {
  it("nonces are unique base64 of 128 bits", () => {
    const seen = new Set(Array.from({ length: 200 }, () => generateNonce()));
    expect(seen.size).toBe(200);
    for (const n of seen) expect(atob(n)).toHaveLength(16);
  });

  it("the head-script hash matches the preferences module's own CSP source", () => {
    expect(INLINE_SCRIPT_HASHES).toEqual([cspHashOf(PREFERENCES_HEAD_SCRIPT)]);
    expect(INLINE_SCRIPT_HASHES[0]).toBe(preferencesHeadScriptCspSource());
  });
});
