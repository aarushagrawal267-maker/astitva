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

/** Public 3D files that are fetched cross-origin by viewers (CORS, §20.2A). */
export function isPublic3dPath(pathname: string): boolean {
  return underPrefix(pathname, "/vendor/3d") || underPrefix(pathname, "/media");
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
  if (underPrefix(pathname, "/admin")) {
    if (underPrefix(pathname, "/admin/login")) return null;
    return cookieNames.has(STAFF_SESSION_COOKIE) ? null : "/admin/login";
  }
  if (underPrefix(pathname, "/account")) {
    return cookieNames.has(CUSTOMER_SESSION_COOKIE) ? null : "/login";
  }
  return null;
}
