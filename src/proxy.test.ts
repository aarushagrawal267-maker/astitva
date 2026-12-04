import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** Loads the proxy with a fresh environment (it reads its configuration once at module load). */
async function loadProxy(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return (await import("./proxy")).proxy;
}

function req(path: string, init: { method?: string; headers?: Record<string, string> } = {}) {
  return new NextRequest(new URL(path, "http://localhost:3000"), {
    method: init.method ?? "GET",
    headers: { accept: "text/html", ...init.headers },
  });
}

/** Request headers the proxy forwards to the app (NextResponse.next encodes them on the response). */
const forwarded = (res: Response, name: string) => res.headers.get(`x-middleware-request-${name}`);

const baseEnv = { APP_ENV: "test", APP_URL: "http://localhost:3000", MAINTENANCE_MODE: "", NODE_ENV: "test", BACKEND_ENABLED: "" };
/** The full build: sign-in redirects and nonce CSP on per-user routes. */
const backendEnv = { ...baseEnv, BACKEND_ENABLED: "1" };

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy", () => {
  it("static routes get the static CSP and a request id, echoed and forwarded", async () => {
    const proxy = await loadProxy(baseEnv);
    const res = proxy(req("/piece/demo"));
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    const id = res.headers.get("x-request-id");
    expect(id).toMatch(/^req_/);
    expect(forwarded(res, "x-request-id")).toBe(id);
    expect(forwarded(res, "x-nonce")).toBeNull();
  });

  it("frontend-only mode: per-user routes get the static CSP and no sign-in redirect", async () => {
    const proxy = await loadProxy(baseEnv);
    for (const path of ["/bag", "/checkout", "/account", "/account/orders", "/search?q=x", "/verify/AST1-DEMO-0001-7", "/admin"]) {
      const res = proxy(req(path));
      expect(res.status, path).toBe(200);
      expect(res.headers.get("location"), path).toBeNull();
      expect(forwarded(res, "x-nonce"), path).toBeNull();
      expect(res.headers.get("content-security-policy"), path).toContain("script-src 'self' 'unsafe-inline'");
    }
  });

  it("per-user routes get a fresh nonce in the response and request CSP", async () => {
    const proxy = await loadProxy(backendEnv);
    const cookie = { cookie: "__Host-astitva_staff=opaque" };
    const a = proxy(req("/admin/orders", { headers: cookie }));
    const b = proxy(req("/admin/orders", { headers: cookie }));
    const nonceA = forwarded(a, "x-nonce");
    expect(nonceA).toBeTruthy();
    expect(nonceA).not.toBe(forwarded(b, "x-nonce"));
    expect(a.headers.get("content-security-policy")).toContain(`'nonce-${nonceA ?? ""}' 'strict-dynamic'`);
    expect(forwarded(a, "content-security-policy")).toBe(a.headers.get("content-security-policy"));
  });

  it("ignores a client-supplied nonce and keeps a safe incoming request id", async () => {
    const proxy = await loadProxy(baseEnv);
    const res = proxy(req("/piece/demo", { headers: { "x-nonce": "attacker", "x-request-id": "upstream-12345678" } }));
    expect(forwarded(res, "x-nonce")).toBeNull();
    expect(res.headers.get("x-request-id")).toBe("upstream-12345678");
  });

  it("pages that can show 3D allow workers, blob:/data: media and WebAssembly", async () => {
    for (const env of [baseEnv, backendEnv]) {
      const proxy = await loadProxy(env);
      for (const path of ["/piece/dhokra-horse", "/viewing-room", "/lab/3d"]) {
        const csp = proxy(req(path)).headers.get("content-security-policy") ?? "";
        expect(csp, path).toContain("worker-src 'self' blob:");
        expect(csp, path).toMatch(/img-src [^;]*data:[^;]*blob:/);
        expect(csp, path).toMatch(/connect-src [^;]*blob: data:/);
        expect(csp, path).toMatch(/script-src [^;]*'wasm-unsafe-eval'/);
      }
    }
  });

  it("demo and lab models answer CORS for allowed origins", async () => {
    const proxy = await loadProxy(baseEnv);
    for (const path of ["/demo/models/dhokra-horse.glb", "/lab/models/demo-lota.glb"]) {
      const res = proxy(req(path, { headers: { origin: "http://localhost:3000" } }));
      expect(res.headers.get("access-control-allow-origin"), path).toBe("http://localhost:3000");
    }
  });

  it("API routes get a locked-down CSP", async () => {
    const proxy = await loadProxy(baseEnv);
    const res = proxy(req("/api/v1/cart", { headers: { accept: "application/json" } }));
    expect(res.headers.get("content-security-policy")).toMatch(/^default-src 'none'/);
  });

  it("redirects to sign-in when the session cookie is absent", async () => {
    const proxy = await loadProxy(backendEnv);
    const res = proxy(req("/admin/orders?status=open"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/admin/login");
    expect(location.searchParams.get("next")).toBe("/admin/orders?status=open");
    expect(proxy(req("/admin/login")).status).toBe(200);
    expect(new URL(proxy(req("/account")).headers.get("location") ?? "").pathname).toBe("/login");
  });

  it("maintenance mode: 503 for public pages and APIs; admin, health and webhooks stay up", async () => {
    const proxy = await loadProxy({ ...baseEnv, MAINTENANCE_MODE: "1", MAINTENANCE_RETRY_AFTER: "1800" });
    const page = proxy(req("/collections"));
    expect(page.status).toBe(503);
    expect(page.headers.get("retry-after")).toBe("1800");
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(await page.text()).toContain("briefly closed");

    const api = proxy(req("/api/v1/cart", { headers: { accept: "application/json" } }));
    expect(api.status).toBe(503);
    expect(api.headers.get("content-type")).toBe("application/problem+json");

    expect(proxy(req("/api/health")).status).toBe(200);
    expect(proxy(req("/api/webhooks/test", { method: "POST" })).status).toBe(200);
    expect(proxy(req("/admin", { headers: { cookie: "__Host-astitva_staff=x" } })).status).toBe(200);
  });

  it("/lab is rewritten to not-found in production and served elsewhere", async () => {
    let proxy = await loadProxy({ ...baseEnv, APP_ENV: "production", APP_URL: "https://astitva.example" });
    const prod = proxy(req("/lab/3d"));
    expect(prod.headers.get("x-middleware-rewrite")).toContain("/_not-available");
    expect(prod.headers.get("x-robots-tag")).toBe("noindex, nofollow");

    proxy = await loadProxy(baseEnv);
    expect(proxy(req("/lab/3d")).headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("production sends X-Robots-Tag per route", async () => {
    const proxy = await loadProxy({ ...baseEnv, APP_ENV: "production", APP_URL: "https://astitva.example" });
    expect(proxy(req("/checkout")).headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(proxy(req("/search?q=dhokra")).headers.get("x-robots-tag")).toBe("noindex, follow");
    expect(proxy(req("/piece/demo")).headers.get("x-robots-tag")).toBeNull();
    expect(proxy(req("/piece/demo")).headers.get("content-security-policy")).toContain("upgrade-insecure-requests");
  });

  it("answers CORS for public 3D files from allowed origins only", async () => {
    const proxy = await loadProxy({ ...baseEnv, CORS_ALLOWED_ORIGINS: "https://staging.astitva.example" });
    const ok = proxy(req("/media/m3d/glb/0123456789abcdef.glb", { headers: { origin: "https://staging.astitva.example" } }));
    expect(ok.headers.get("access-control-allow-origin")).toBe("https://staging.astitva.example");
    const bad = proxy(req("/media/m3d/glb/0123456789abcdef.glb", { headers: { origin: "https://evil.example" } }));
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
    const pre = proxy(
      req("/vendor/3d/basis/basis_transcoder.wasm", {
        method: "OPTIONS",
        headers: { origin: "https://staging.astitva.example", "access-control-request-method": "GET" },
      }),
    );
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-methods")).toBe("GET, HEAD");
  });

  it("sets the default currency cookie from the geo hint on first HTML visit only", async () => {
    const proxy = await loadProxy(baseEnv);
    const first = proxy(req("/", { headers: { "x-vercel-ip-country": "GB", "sec-fetch-dest": "document" } }));
    expect(first.cookies.get("astitva_cur")?.value).toBe("GBP");
    const returning = proxy(
      req("/", { headers: { "x-vercel-ip-country": "GB", "sec-fetch-dest": "document", cookie: "astitva_cur=INR" } }),
    );
    expect(returning.cookies.get("astitva_cur")).toBeUndefined();
    const asset = proxy(req("/", { headers: { "x-vercel-ip-country": "GB", "sec-fetch-dest": "empty" } }));
    expect(asset.cookies.get("astitva_cur")).toBeUndefined();
  });
});
