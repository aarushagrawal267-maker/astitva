/**
 * Route classification used by src/proxy.ts (§2 routes, §6.1, §6.2, §17, §18.3). Pure functions of
 * the pathname so they can be unit-tested and reasoned about in one place.
 */

/** True when `pathname` is `prefix` or below it (`/admin` matches `/admin` and `/admin/x`, not `/administer`). */
export function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`);
}

const underAny = (pathname: string, prefixes: readonly string[]) => prefixes.some((p) => underPrefix(pathname, p));

/**
 * Routes rendered per request with a per-request CSP nonce and `'strict-dynamic'` (§17.2).
 *
 * Why not every route: with Cache Components a fully static page is served from the prerender,
 * which has no request and therefore no nonce on Next's inline scripts; a nonce policy would block
 * its hydration (node_modules/next/dist/docs/app/guides/content-security-policy.md, "Static vs
 * Dynamic Rendering with CSP"). Catalogue and editorial routes must stay static/ISR (§6.2), so they
 * use the static policy (see csp.ts). These prefixes are the ones §6.2 makes dynamic and per-user;
 * their layouts read the session (or the route reads a token/search params), so they always render
 * per request and Next stamps the nonce on its scripts. A page added under one of these prefixes
 * MUST stay dynamic (session guard, `await connection()`), otherwise it will not hydrate.
 * Applied only when BACKEND_ENABLED=1; FRONTEND-ONLY MODE uses the static policy everywhere (see
 * `documentScriptMode` below).
 */
export const NONCE_ROUTE_PREFIXES = [
  "/admin",
  "/account",
  "/bag",
  "/checkout",
  "/order",
  "/quote",
  "/search",
  "/lab",
  "/api/v1/payments/test-gateway",
] as const;

/** `/verify/<code>` is dynamic (live certificate status, §6.2); the `/verify` landing page is static. */
function isVerifyCode(pathname: string): boolean {
  return pathname.startsWith("/verify/") && pathname.length > "/verify/".length;
}

export function usesNonce(pathname: string): boolean {
  return underAny(pathname, NONCE_ROUTE_PREFIXES) || isVerifyCode(pathname);
}

/**
 * Which CSP script mode a document gets, given the build mode (config.ts `backendEnabled`).
 *
 * FRONTEND-ONLY MODE (BACKEND_ENABLED unset, the current build): always "static". None of the
 * nonce routes renders per request in this build: /bag, /checkout and /account are client-side
 * demo previews with no session guard, and /search and /verify/<code> read searchParams/params
 * inside <Suspense>, so with Cache Components (Partial Prerendering) they are served from a
 * prerendered static shell. Next can only stamp a nonce on scripts it renders for a request; the
 * shell's inline bootstrap and Flight scripts would carry none and a nonce policy would block them,
 * so hydration would fail (node_modules/next/dist/docs/app/guides/content-security-policy.md,
 * "Static vs Dynamic Rendering with CSP": PPR is incompatible with nonces). The static policy is
 * the same one every catalogue and editorial page already uses (csp.ts).
 *
 * Full build (BACKEND_ENABLED=1): "nonce" on NONCE_ROUTE_PREFIXES and /verify/<code>, which must
 * then render entirely per request (session guard or `await connection()` in the layout, outside
 * any Suspense boundary). Before turning the flag on, check each of these routes hydrates under
 * the nonce policy in a production build (`next build && next start`).
 */
export function documentScriptMode(pathname: string, backendEnabled: boolean): "nonce" | "static" {
  return backendEnabled && usesNonce(pathname) ? "nonce" : "static";
}

/** JSON and webhook endpoints. HTML served from /api (the test payment gateway) is a document. */
export function isApiRoute(pathname: string): boolean {
  return underPrefix(pathname, "/api") && !underPrefix(pathname, "/api/v1/payments/test-gateway");
}

/**
 * The built-in test payment gateway's hosted page (§11.3, build brief "Payments"). Same origin; it
 * may be shown in a same-origin frame by checkout, so it alone allows `frame-ancestors 'self'`.
 */
export function isTestGatewayRoute(pathname: string): boolean {
  return underPrefix(pathname, "/api/v1/payments/test-gateway");
}

export function isLabRoute(pathname: string): boolean {
  return underPrefix(pathname, "/lab");
}

/** Public 3D files that are fetched cross-origin by viewers (CORS, §20.2A), demo and lab models included. */
const PUBLIC_3D_PREFIXES = ["/vendor/3d", "/media", "/demo/models", "/lab/models"] as const;

export function isPublic3dPath(pathname: string): boolean {
  return underAny(pathname, PUBLIC_3D_PREFIXES);
}

/**
 * X-Robots-Tag per route in production (§18.3). Pages that must not be indexed are NOT blocked in
 * robots.txt (crawlers must fetch them to see noindex), except /admin, /api and /lab.
 * Non-production environments are noindex everywhere (set in next.config.ts).
 */
const NOINDEX_PREFIXES = [
  "/admin",
  "/lab",
  "/api",
  "/account",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/confirm-email",
  "/bag",
  "/checkout",
  "/order",
  "/quote",
  "/track",
  "/email-preferences",
  "/maintenance",
] as const;

export function robotsTagFor(pathname: string): string | null {
  if (underAny(pathname, NOINDEX_PREFIXES) || isVerifyCode(pathname)) return "noindex, nofollow";
  if (underPrefix(pathname, "/search")) return "noindex, follow";
  return null;
}

/**
 * Paths that keep working in maintenance mode: the admin (to switch it off and run the business),
 * health checks, provider webhooks and job callbacks (payments must still settle; webhooks are the
 * source of truth, §11), signing keys and security.txt (/.well-known), and the maintenance page.
 */
const MAINTENANCE_EXEMPT_PREFIXES = [
  "/admin",
  "/api/health",
  "/api/webhooks",
  "/api/inngest",
  "/api/internal",
  "/api/v1/admin",
  "/.well-known",
  "/maintenance",
  "/_next",
] as const;

export function isMaintenanceExempt(pathname: string): boolean {
  return underAny(pathname, MAINTENANCE_EXEMPT_PREFIXES) || pathname === "/robots.txt" || pathname === "/favicon.ico";
}

/** Customer cookie and staff cookie (build brief, "Session cookies"). Presence only; never validated here. */
export const CUSTOMER_SESSION_COOKIE = "__Host-astitva_session";
export const STAFF_SESSION_COOKIE = "__Host-astitva_staff";

/**
 * Coarse auth-cookie presence check (§6.2 "Edge middleware"): saves a render for visitors who are
 * certainly signed out. The real check is the session guard in the layout and in every data call
 * (§6.1, §10); this is never relied on for authorisation.
 * Returns the sign-in path to redirect to, or null.
 */
export function signInRedirectFor(pathname: string, cookieNames: ReadonlySet<string>): string | null {
  return coarseSignInRedirect(pathname, cookieNames);
}

/**
 * The proxy's entry point for the coarse sign-in redirect. FRONTEND-ONLY MODE (BACKEND_ENABLED
 * unset): never redirects. /account is a public demo preview with no session, and /admin is the
 * honest "coming with the backend" page; there is no sign-in to send anyone to. The full build
 * (BACKEND_ENABLED=1) restores the redirect for /account and /admin.
 */
export function signInRedirectForMode(
  pathname: string,
  cookieNames: ReadonlySet<string>,
  backendEnabled: boolean,
): string | null {
  return backendEnabled ? coarseSignInRedirect(pathname, cookieNames) : null;
}

function coarseSignInRedirect(pathname: string, cookieNames: ReadonlySet<string>): string | null {
  if (underPrefix(pathname, "/admin")) {
    if (underPrefix(pathname, "/admin/login")) return null;
    return cookieNames.has(STAFF_SESSION_COOKIE) ? null : "/admin/login";
  }
  if (underPrefix(pathname, "/account")) {
    return cookieNames.has(CUSTOMER_SESSION_COOKIE) ? null : "/login";
  }
  return null;
}
