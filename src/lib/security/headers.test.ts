import { describe, expect, it } from "vitest";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { originOf, parseSentryDsn, readSecurityConfig } from "./config";
import { baselineSecurityHeaders, crossOriginOpenerPolicy, hstsHeader, permissionsPolicy } from "./headers";
import { IMMUTABLE, THREE_D_CONTENT_TYPES, buildHeaderRules } from "./static-headers";
import { CONTENT_TYPES } from "@/server/storage/content-types";

const local = readSecurityConfig({ APP_ENV: "local", APP_URL: "http://localhost:3000" });
const prod = readSecurityConfig({ APP_ENV: "production", APP_URL: "https://astitva.example" });

const asMap = (pairs: { key: string; value: string }[]) => new Map(pairs.map((p) => [p.key, p.value]));

/** Headers Next would apply to `path`, later rules overriding earlier ones (as Next does). */
function headersFor(rules: ReturnType<typeof buildHeaderRules>, path: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const rule of rules) {
    const match = getPathMatch(rule.source, { strict: true, removeUnnamedParams: true });
    if (match(path)) for (const h of rule.headers) out.set(h.key, h.value);
  }
  return out;
}

describe("baseline security headers", () => {
  it("sets nosniff, referrer policy, COOP, Permissions-Policy on every response", () => {
    const h = asMap(baselineSecurityHeaders(local));
    expect(h.get("X-Content-Type-Options")).toBe("nosniff");
    expect(h.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(h.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(h.get("Permissions-Policy")).toBe(permissionsPolicy(local));
  });

  it("HSTS only in production; preload only when opted in", () => {
    expect(hstsHeader(local)).toBeNull();
    expect(asMap(baselineSecurityHeaders(local)).has("Strict-Transport-Security")).toBe(false);
    expect(hstsHeader(prod)).toBe("max-age=63072000; includeSubDomains");
    expect(hstsHeader(readSecurityConfig({ APP_ENV: "production", HSTS_PRELOAD: "1" }))).toMatch(/; preload$/);
    expect(asMap(baselineSecurityHeaders(prod)).get("Strict-Transport-Security")).toBe(hstsHeader(prod));
  });

  it("non-production is noindex everywhere; production decides per route", () => {
    expect(asMap(baselineSecurityHeaders(local)).get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(asMap(baselineSecurityHeaders(prod)).has("X-Robots-Tag")).toBe(false);
  });
});

describe("Permissions-Policy", () => {
  const parse = (v: string) => new Map(v.split(", ").map((d) => d.split("=") as [string, string]));

  it("allows WebXR for our origin only and denies camera, microphone, geolocation (§17.2)", () => {
    const p = parse(permissionsPolicy(local));
    expect(p.get("xr-spatial-tracking")).toBe("(self)");
    expect(p.get("camera")).toBe("()");
    expect(p.get("microphone")).toBe("()");
    expect(p.get("geolocation")).toBe("()");
    expect(p.get("payment")).toBe("(self)");
    expect(p.get("browsing-topics")).toBe("()");
  });

  it("delegates payment to provider frames only when enabled", () => {
    const p = parse(permissionsPolicy(readSecurityConfig({ STRIPE_SECRET_KEY: "sk", RAZORPAY_KEY_ID: "rzp" })));
    expect(p.get("payment")).toBe('(self "https://js.stripe.com" "https://api.razorpay.com")');
  });

  it("COOP relaxes to allow pop-ups only when Razorpay is enabled", () => {
    expect(crossOriginOpenerPolicy(local)).toBe("same-origin");
    expect(crossOriginOpenerPolicy(readSecurityConfig({ RAZORPAY_KEY_ID: "rzp" }))).toBe("same-origin-allow-popups");
  });
});

describe("next.config headers() rules", () => {
  const rules = buildHeaderRules(prod);

  it("every path gets the baseline", () => {
    expect(headersFor(rules, "/about").get("X-Content-Type-Options")).toBe("nosniff");
    expect(headersFor(rules, "/piece/x").get("Strict-Transport-Security")).toBe(hstsHeader(prod));
  });

  it("serves 3D and wasm files with explicit content types and noindex (§20.2A, §18)", () => {
    expect(headersFor(rules, "/media/m3d/glb/0123456789abcdef.glb").get("Content-Type")).toBe("model/gltf-binary");
    expect(headersFor(rules, "/media/m3d/usdz/0123456789abcdef.usdz").get("Content-Type")).toBe("model/vnd.usdz+zip");
    expect(headersFor(rules, "/media/m3d/ktx2/0123456789abcdef.ktx2").get("Content-Type")).toBe("image/ktx2");
    expect(headersFor(rules, "/media/m3d/hdr/0123456789abcdef.hdr").get("Content-Type")).toBe("image/vnd.radiance");
    expect(headersFor(rules, "/vendor/3d/basis-1.50/basis_transcoder.wasm").get("Content-Type")).toBe("application/wasm");
    expect(headersFor(rules, "/media/m3d/glb/0123456789abcdef.glb").get("X-Robots-Tag")).toBe("noindex");
    expect(headersFor(rules, "/piece/glbx").has("Content-Type")).toBe(false);
  });

  it("caches content-hashed 3D files and versioned decoders immutably, nothing else", () => {
    expect(headersFor(rules, "/media/m3d/glb/0123456789abcdef.glb").get("Cache-Control")).toBe(IMMUTABLE);
    expect(headersFor(rules, "/vendor/3d/draco-1.5.7/draco_decoder.wasm").get("Cache-Control")).toBe(IMMUTABLE);
    for (const path of ["/demo/models/dhokra-horse.glb", "/lab/models/demo-lota.glb"]) {
      expect(headersFor(rules, path).get("Cache-Control"), path).toBe(IMMUTABLE);
      expect(headersFor(rules, path).get("Content-Type"), path).toBe("model/gltf-binary");
      expect(headersFor(rules, path).get("Cross-Origin-Resource-Policy"), path).toBe("cross-origin");
    }
    expect(headersFor(rules, "/demo/models/x.usdz").get("Content-Type")).toBe("model/vnd.usdz+zip");
    expect(headersFor(rules, "/lab/models/x.ktx2").get("Content-Type")).toBe("image/ktx2");
    expect(headersFor(rules, "/lab/models/three-r187/x.wasm").get("Content-Type")).toBe("application/wasm");
    expect(headersFor(rules, "/media/products/x.jpg").has("Cache-Control")).toBe(false);
    expect(headersFor(rules, "/").has("Cache-Control")).toBe(false);
  });

  it("agrees with the storage layer's content types", () => {
    for (const [ext, type] of Object.entries(THREE_D_CONTENT_TYPES)) {
      const stored = (CONTENT_TYPES as Record<string, string>)[ext];
      if (stored) expect(stored).toBe(type);
    }
  });
});

describe("config parsing", () => {
  it("parses origins and ignores junk", () => {
    expect(originOf("https://a.example/path?x")).toBe("https://a.example");
    expect(originOf("javascript:alert(1)")).toBeNull();
    expect(originOf("")).toBeNull();
    expect(originOf(undefined)).toBeNull();
  });

  it("parses Sentry DSNs and rejects malformed ones", () => {
    expect(parseSentryDsn("https://k@o1.ingest.de.sentry.io/99", "production")).toEqual({
      ingestOrigin: "https://o1.ingest.de.sentry.io",
      cspReportUrl: "https://o1.ingest.de.sentry.io/api/99/security/?sentry_key=k&sentry_environment=production",
    });
    expect(parseSentryDsn("http://k@host/1", "x")).toBeNull();
    expect(parseSentryDsn("https://host/1", "x")).toBeNull();
    expect(parseSentryDsn("not a url", "x")).toBeNull();
  });

  it("defaults safely and handles inline .env comments", () => {
    const c = readSecurityConfig({ APP_ENV: "nonsense", MAINTENANCE_MODE: "1  # on" });
    expect(c.appEnv).toBe("local");
    expect(c.appOrigin).toBe("http://localhost:3000");
    expect(c.maintenance).toEqual({ enabled: true, retryAfterSeconds: 3600 });
    expect(c.labEnabled).toBe(true);
    expect(readSecurityConfig({ APP_ENV: "production" }).labEnabled).toBe(false);
  });

  it("CORS origins: app origin, explicit list, Vercel preview URLs outside production", () => {
    const c = readSecurityConfig({
      APP_ENV: "preview",
      APP_URL: "https://staging.astitva.example",
      CORS_ALLOWED_ORIGINS: "https://astitva.example, nonsense",
      VERCEL_URL: "astitva-git-x.vercel.app",
    });
    expect(c.corsOrigins).toEqual([
      "https://staging.astitva.example",
      "https://astitva.example",
      "https://astitva-git-x.vercel.app",
    ]);
  });
});
