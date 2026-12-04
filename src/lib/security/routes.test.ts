import { describe, expect, it } from "vitest";
import { readSecurityConfig } from "./config";
import { corsHeadersFor, preflightHeadersFor, r2PublicBucketCorsRules } from "./cors";
import { CURRENCY_COOKIE_NAME, countryFromHeaders, defaultCurrencyFor } from "./geo";
import { checkHealth, sanitizeVersion } from "./health";
import { maintenanceHtml, maintenanceProblem } from "./maintenance";
import { generateRequestId, isValidIncomingRequestId, resolveRequestId } from "./request-id";
import {
  CUSTOMER_SESSION_COOKIE,
  STAFF_SESSION_COOKIE,
  documentScriptMode,
  isApiRoute,
  isMaintenanceExempt,
  robotsTagFor,
  signInRedirectFor,
  signInRedirectForMode,
  underPrefix,
  usesNonce,
} from "./routes";
import { buildSecurityTxt, securityContact } from "./security-txt";
import { CURRENCY_COOKIE } from "@/lib/preferences/head-script";

describe("route classification", () => {
  it("prefix matching respects segment boundaries", () => {
    expect(underPrefix("/admin", "/admin")).toBe(true);
    expect(underPrefix("/admin/orders", "/admin")).toBe(true);
    expect(underPrefix("/administer", "/admin")).toBe(false);
  });

  it("nonce CSP only on per-user dynamic routes; catalogue and editorial stay static", () => {
    for (const p of ["/admin", "/admin/orders/1", "/account/orders", "/checkout", "/bag", "/search", "/verify/ABCD-EFGH-JKMN-P"]) {
      expect(usesNonce(p), p).toBe(true);
    }
    for (const p of ["/", "/piece/a-piece", "/collections", "/verify", "/journal/x", "/viewing-room", "/login"]) {
      expect(usesNonce(p), p).toBe(false);
    }
  });

  it("frontend-only mode uses the static CSP everywhere; the full build uses nonces on per-user routes", () => {
    for (const p of ["/bag", "/checkout", "/account", "/search", "/verify/ABCD-EFGH-JKMN-P", "/admin"]) {
      expect(documentScriptMode(p, false), p).toBe("static");
      expect(documentScriptMode(p, true), p).toBe("nonce");
    }
    expect(documentScriptMode("/piece/x", true)).toBe("static");
  });

  it("frontend-only mode never redirects to sign-in", () => {
    const none = new Set<string>();
    expect(signInRedirectForMode("/account", none, false)).toBeNull();
    expect(signInRedirectForMode("/admin", none, false)).toBeNull();
    expect(signInRedirectForMode("/account", none, true)).toBe("/login");
  });

  it("the test payment gateway page is a document, not an API response", () => {
    expect(isApiRoute("/api/v1/orders")).toBe(true);
    expect(isApiRoute("/api/v1/payments/test-gateway/pay_1")).toBe(false);
  });

  it("robots: admin, lab, account, checkout and verify codes are noindex; search is noindex,follow", () => {
    expect(robotsTagFor("/admin/orders")).toBe("noindex, nofollow");
    expect(robotsTagFor("/lab/3d")).toBe("noindex, nofollow");
    expect(robotsTagFor("/account")).toBe("noindex, nofollow");
    expect(robotsTagFor("/checkout")).toBe("noindex, nofollow");
    expect(robotsTagFor("/verify/ABCD-EFGH-JKMN-P")).toBe("noindex, nofollow");
    expect(robotsTagFor("/verify")).toBeNull();
    expect(robotsTagFor("/search")).toBe("noindex, follow");
    expect(robotsTagFor("/piece/x")).toBeNull();
  });

  it("maintenance keeps admin, health, webhooks and well-known up, and nothing public", () => {
    for (const p of ["/admin", "/admin/settings", "/api/health", "/api/webhooks/razorpay", "/.well-known/security.txt", "/maintenance"]) {
      expect(isMaintenanceExempt(p), p).toBe(true);
    }
    for (const p of ["/", "/piece/x", "/checkout", "/api/v1/cart", "/api/healthz", "/verify/X"]) {
      expect(isMaintenanceExempt(p), p).toBe(false);
    }
  });

  it("coarse sign-in redirect only when the session cookie is absent", () => {
    const none = new Set<string>();
    expect(signInRedirectFor("/admin/orders", none)).toBe("/admin/login");
    expect(signInRedirectFor("/admin/login", none)).toBeNull();
    expect(signInRedirectFor("/admin/orders", new Set([STAFF_SESSION_COOKIE]))).toBeNull();
    // A customer cookie never opens the admin.
    expect(signInRedirectFor("/admin", new Set([CUSTOMER_SESSION_COOKIE]))).toBe("/admin/login");
    expect(signInRedirectFor("/account/orders", none)).toBe("/login");
    expect(signInRedirectFor("/account", new Set([CUSTOMER_SESSION_COOKIE]))).toBeNull();
    expect(signInRedirectFor("/piece/x", none)).toBeNull();
  });
});

describe("request id", () => {
  it("generates req_ + 26 Crockford characters, time-ordered", () => {
    const a = generateRequestId(1_700_000_000_000);
    const b = generateRequestId(1_700_000_000_001);
    expect(a).toMatch(/^req_[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(a.slice(0, 14) < b.slice(0, 14)).toBe(true);
    expect(new Set(Array.from({ length: 100 }, () => generateRequestId())).size).toBe(100);
  });

  it("reuses safe incoming ids and replaces unsafe ones", () => {
    expect(resolveRequestId("req_01JABCDEF0123456789ABCDEFG")).toBe("req_01JABCDEF0123456789ABCDEFG");
    expect(isValidIncomingRequestId("abc\r\nSet-Cookie: x=1")).toBe(false);
    expect(isValidIncomingRequestId("<script>")).toBe(false);
    expect(isValidIncomingRequestId("x".repeat(200))).toBe(false);
    expect(resolveRequestId(null)).toMatch(/^req_/);
  });
});

describe("CORS for public 3D files", () => {
  const config = readSecurityConfig({ APP_URL: "https://astitva.example", CORS_ALLOWED_ORIGINS: "https://staging.astitva.example" });

  it("echoes allowed origins only, never credentials", () => {
    expect(corsHeadersFor(config, "https://astitva.example")["Access-Control-Allow-Origin"]).toBe("https://astitva.example");
    expect(corsHeadersFor(config, "https://evil.example")).toEqual({ Vary: "Origin" });
    expect(corsHeadersFor(config, null)).toEqual({ Vary: "Origin" });
    expect(JSON.stringify(corsHeadersFor(config, "https://astitva.example"))).not.toMatch(/Credentials/);
  });

  it("preflight allows GET/HEAD with Range", () => {
    const pre = preflightHeadersFor(config, "https://staging.astitva.example");
    expect(pre?.["Access-Control-Allow-Methods"]).toBe("GET, HEAD");
    expect(pre?.["Access-Control-Allow-Headers"]).toBe("Range");
    expect(preflightHeadersFor(config, "https://evil.example")).toBeNull();
  });

  it("R2 bucket rules mirror the same origins", () => {
    const [rule] = r2PublicBucketCorsRules(config);
    expect(rule?.AllowedOrigins).toEqual(["https://astitva.example", "https://staging.astitva.example"]);
    expect(rule?.AllowedMethods).toEqual(["GET", "HEAD"]);
  });
});

describe("geo currency hint", () => {
  it("uses the same cookie the head script reads", () => {
    expect(CURRENCY_COOKIE_NAME).toBe(CURRENCY_COOKIE);
  });

  it("maps countries to display currencies", () => {
    expect(defaultCurrencyFor("IN")).toBe("INR");
    expect(defaultCurrencyFor("US")).toBe("USD");
    expect(defaultCurrencyFor("GB")).toBe("GBP");
    expect(defaultCurrencyFor("AE")).toBe("AED");
    expect(defaultCurrencyFor("DE")).toBe("EUR");
    expect(defaultCurrencyFor("JP")).toBeNull();
    expect(defaultCurrencyFor(null)).toBeNull();
  });

  it("reads Vercel or Cloudflare headers and ignores unknown values", () => {
    expect(countryFromHeaders(new Headers({ "x-vercel-ip-country": "in" }))).toBe("IN");
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "GB" }))).toBe("GB");
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "XX" }))).toBeNull();
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "T1" }))).toBeNull();
    expect(countryFromHeaders(new Headers())).toBeNull();
  });
});

describe("maintenance bodies", () => {
  it("HTML page escapes the reference and has no script", () => {
    const html = maintenanceHtml({ retryAfterSeconds: 7200, requestId: "<x>" });
    expect(html).toContain("&lt;x&gt;");
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("in about 2 hours");
  });

  it("API body is an RFC 9457 problem", () => {
    expect(JSON.parse(maintenanceProblem("req_1"))).toMatchObject({ status: 503, code: "MAINTENANCE", requestId: "req_1" });
  });
});

describe("health probe", () => {
  it("reports ok when SELECT 1 answers", async () => {
    await expect(checkHealth(async () => [{ "?column?": 1 }], "0.1.0+abc1234")).resolves.toEqual({
      status: "ok",
      db: "ok",
      version: "0.1.0+abc1234",
    });
  });

  it("reports ok with db not_configured when the deployment has no database (frontend-only)", async () => {
    await expect(checkHealth(null, "0.1.0")).resolves.toEqual({ status: "ok", db: "not_configured", version: "0.1.0" });
  });

  it("reports down without throwing or leaking the error", async () => {
    const report = await checkHealth(async () => {
      throw new Error("password authentication failed for user astitva at db.internal:5432");
    }, "0.1.0");
    expect(report).toEqual({ status: "degraded", db: "down", version: "0.1.0" });
    expect(JSON.stringify(report)).not.toMatch(/password|internal/);
  });

  it("times out a hanging database", async () => {
    const report = await checkHealth(() => new Promise(() => undefined), "0.1.0", 20);
    expect(report.db).toBe("down");
  });

  it("sanitises the version string", () => {
    expect(sanitizeVersion("0.1.0+abc1234")).toBe("0.1.0+abc1234");
    expect(sanitizeVersion("postgres://user:pw@host/db")).toBe("unknown");
    expect(sanitizeVersion(undefined)).toBe("unknown");
  });
});

describe("security.txt", () => {
  it("has Contact, a future Expires and Canonical (RFC 9116)", () => {
    const now = new Date("2026-12-04T10:00:00.000Z");
    const txt = buildSecurityTxt({ contact: "mailto:security@astitva.example", appOrigin: "https://astitva.example", now });
    expect(txt).toContain("Contact: mailto:security@astitva.example\n");
    expect(txt).toContain("Expires: 2027-06-02T10:00:00Z\n");
    expect(txt).toContain("Canonical: https://astitva.example/.well-known/security.txt\n");
  });

  it("falls back to the contact page for missing or malformed contacts", () => {
    expect(securityContact(undefined, "https://a.example")).toBe("https://a.example/contact");
    expect(securityContact("javascript:alert(1)", "https://a.example")).toBe("https://a.example/contact");
    expect(securityContact("https://a.example/security", "https://a.example")).toBe("https://a.example/security");
  });
});
