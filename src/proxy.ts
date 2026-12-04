/**
 * Proxy (Next 16's replacement for middleware). Runs before routing on every request except static
 * build assets and plain static files (see `config.matcher`). Responsibilities (§6.2 "Edge
 * middleware", §17.2, §20.2A, §21.2), and nothing else; no database access:
 *
 * 1. Request ID: reuse a well-formed incoming `x-request-id` or mint `req_<ULID>`; forwarded to the
 *    app as a request header and echoed on the response (§7.15).
 * 2. /lab/* returns 404 when APP_ENV=production (3D prototype routes, §21.2).
 * 3. Maintenance mode (MAINTENANCE_MODE=1): 503 with Retry-After for public routes; admin, health,
 *    webhooks and /.well-known stay up (src/lib/security/maintenance.ts).
 * 4. CORS for public 3D files on our origin (/vendor/3d, local /media) (§20.2A).
 * 5. Coarse auth-cookie presence check for /account and /admin (§6.2); the real check is the
 *    session guard in layouts and data calls. Only with BACKEND_ENABLED=1: in FRONTEND-ONLY MODE
 *    /account is a public demo preview and nothing redirects (routes.ts signInRedirectForMode).
 * 6. Content-Security-Policy per request: nonce + 'strict-dynamic' on per-user dynamic routes,
 *    static policy elsewhere (src/lib/security/csp.ts explains why). FRONTEND-ONLY MODE uses the
 *    static policy on every document, because no route renders per request yet
 *    (routes.ts documentScriptMode).
 * 7. X-Robots-Tag per route in production (§18.3); everything else is noindex outside production
 *    (next.config.ts).
 * 8. Geo hint: first-visit default display-currency cookie (§6.2, §6.5).
 *
 * Headers identical for every response (HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP)
 * come from next.config.ts `headers()`, so static files carry them too.
 */
import { NextResponse, type NextRequest } from "next/server";
import { readSecurityConfig } from "@/lib/security/config";
import { corsHeadersFor, preflightHeadersFor } from "@/lib/security/cors";
import {
  buildApiCsp,
  buildDocumentCsp,
  buildMaintenanceCsp,
  generateNonce,
  reportingEndpointsHeader,
} from "@/lib/security/csp";
import { CURRENCY_COOKIE_NAME, countryFromHeaders, defaultCurrencyFor } from "@/lib/security/geo";
import { INLINE_SCRIPT_HASHES } from "@/lib/security/inline-scripts";
import { isMaintenanceOn, maintenanceHtml, maintenanceProblem } from "@/lib/security/maintenance";
import { REQUEST_ID_HEADER, resolveRequestId } from "@/lib/security/request-id";
import {
  isApiRoute,
  isLabRoute,
  isMaintenanceExempt,
  isPublic3dPath,
  isTestGatewayRoute,
  documentScriptMode,
  robotsTagFor,
  signInRedirectForMode,
} from "@/lib/security/routes";

/** Read once per server instance; env changes need a restart/redeploy (as on Vercel). */
const security = readSecurityConfig();

/** Header the app reads the nonce from (getCspNonce in src/lib/security/nonce.ts). */
const NONCE_HEADER = "x-nonce";

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));

  // 2. Prototype routes do not exist in production. A path under "_" is never a route (private
  // folder convention), so the rewrite renders the app's branded not-found page with status 404.
  if (isLabRoute(pathname) && !security.labEnabled) {
    const res = NextResponse.rewrite(new URL("/_not-available", request.url));
    return withDocumentHeaders(res, pathname, requestId, null);
  }

  // 3. Maintenance mode.
  if (isMaintenanceOn(security) && !isMaintenanceExempt(pathname)) {
    return maintenanceResponse(request, requestId);
  }

  // 4. CORS for public 3D files served from our origin.
  if (isPublic3dPath(pathname)) {
    const origin = request.headers.get("origin");
    if (request.method === "OPTIONS") {
      const pre = preflightHeadersFor(security, origin);
      const res = new NextResponse(null, { status: pre ? 204 : 403, headers: pre ?? { Vary: "Origin" } });
      res.headers.set(REQUEST_ID_HEADER, requestId);
      return res;
    }
    const res = NextResponse.next({ request: { headers: forwardHeaders(request, requestId, null) } });
    for (const [k, v] of Object.entries(corsHeadersFor(security, origin))) res.headers.set(k, v);
    res.headers.set(REQUEST_ID_HEADER, requestId);
    return res;
  }

  // 5. Coarse sign-in redirect when the session cookie is certainly absent.
  const signIn = signInRedirectForMode(
    pathname,
    new Set(request.cookies.getAll().map((c) => c.name)),
    security.backendEnabled,
  );
  if (signIn) {
    const url = new URL(signIn, request.url);
    url.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    const res = NextResponse.redirect(url, 307);
    return withDocumentHeaders(res, pathname, requestId, null);
  }

  // 6. API: locked-down CSP, no nonce.
  if (isApiRoute(pathname)) {
    const res = NextResponse.next({ request: { headers: forwardHeaders(request, requestId, null) } });
    res.headers.set("Content-Security-Policy", buildApiCsp(security));
    res.headers.set(REQUEST_ID_HEADER, requestId);
    const robots = security.isProduction ? robotsTagFor(pathname) : null;
    if (robots) res.headers.set("X-Robots-Tag", robots);
    return res;
  }

  // 6. Documents.
  const nonce = documentScriptMode(pathname, security.backendEnabled) === "nonce" ? generateNonce() : null;
  const csp = buildDocumentCsp(security, {
    mode: nonce ? "nonce" : "static",
    ...(nonce ? { nonce, scriptHashes: INLINE_SCRIPT_HASHES } : {}),
    allowSameOriginFraming: isTestGatewayRoute(pathname),
  });
  const requestHeaders = forwardHeaders(request, requestId, nonce);
  // Next reads the nonce from the request's CSP header and applies it to its own scripts.
  if (nonce) requestHeaders.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  withDocumentHeaders(res, pathname, requestId, null);
  setGeoCurrencyCookie(request, res);
  return res;
}

function forwardHeaders(request: NextRequest, requestId: string, nonce: string | null): Headers {
  const headers = new Headers(request.headers);
  headers.set(REQUEST_ID_HEADER, requestId);
  // Never trust a client-supplied nonce or CSP header.
  headers.delete(NONCE_HEADER);
  headers.delete("content-security-policy");
  if (nonce) headers.set(NONCE_HEADER, nonce);
  return headers;
}

function withDocumentHeaders(res: NextResponse, pathname: string, requestId: string, csp: string | null): NextResponse {
  res.headers.set(REQUEST_ID_HEADER, requestId);
  if (csp) res.headers.set("Content-Security-Policy", csp);
  if (!res.headers.has("Content-Security-Policy")) {
    res.headers.set("Content-Security-Policy", buildDocumentCsp(security, { mode: "static" }));
  }
  const reporting = reportingEndpointsHeader(security);
  if (reporting) res.headers.set("Reporting-Endpoints", reporting);
  const robots = security.isProduction ? robotsTagFor(pathname) : null;
  if (robots) res.headers.set("X-Robots-Tag", robots);
  return res;
}

function maintenanceResponse(request: NextRequest, requestId: string): NextResponse {
  const wantsJson =
    isApiRoute(request.nextUrl.pathname) || !(request.headers.get("accept") ?? "text/html").includes("text/html");
  const headers: Record<string, string> = {
    "Content-Type": wantsJson ? "application/problem+json" : "text/html; charset=utf-8",
    "Retry-After": String(security.maintenance.retryAfterSeconds),
    "Cache-Control": "no-store",
    "Content-Security-Policy": buildMaintenanceCsp(),
    "X-Robots-Tag": "noindex",
    [REQUEST_ID_HEADER]: requestId,
  };
  const body =
    request.method === "HEAD"
      ? null
      : wantsJson
        ? maintenanceProblem(requestId)
        : maintenanceHtml({ retryAfterSeconds: security.maintenance.retryAfterSeconds, requestId });
  return new NextResponse(body, { status: 503, headers });
}

function setGeoCurrencyCookie(request: NextRequest, res: NextResponse) {
  if (request.method !== "GET" || request.cookies.has(CURRENCY_COOKIE_NAME)) return;
  const dest = request.headers.get("sec-fetch-dest");
  const isDocument = dest ? dest === "document" : (request.headers.get("accept") ?? "").includes("text/html");
  if (!isDocument) return;
  const currency = defaultCurrencyFor(countryFromHeaders(request.headers));
  if (!currency) return;
  // Read by the inline head script, so not httpOnly; non-sensitive (§6.5).
  res.cookies.set(CURRENCY_COOKIE_NAME, currency, {
    path: "/",
    sameSite: "lax",
    secure: security.isHttps,
    maxAge: 60 * 60 * 24 * 365,
  });
}

export const config = {
  matcher: [
    // Everything except build assets, image optimisation and plain static files. 3D files
    // (.glb/.usdz/.ktx2/.hdr/.wasm) are NOT excluded: they need CORS answers.
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|css|js|mjs|map|txt|xml|webmanifest)$).*)",
  ],
};
