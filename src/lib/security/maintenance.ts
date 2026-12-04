/**
 * Maintenance mode (§2 /maintenance "served by edge rule during planned downtime", §4 states:
 * "Maintenance: return time, contact", §6.2 "Edge middleware: maintenance flag").
 *
 * Switch: MAINTENANCE_MODE=1 in the deployment environment (Vercel: change the variable and
 * redeploy, or promote a build that has it). The proxy has no database access (§6.2), so a
 * Setting-based switch (`site.maintenance` in the platform settings registry) would need a value
 * the proxy can read without Postgres, such as Vercel Edge Config written by `setSetting`'s
 * consumer; that is a later step and this module's `isMaintenanceOn` is the single place to add it.
 *
 * The proxy answers with a self-contained 503 page (no scripts, no external assets) rather than a
 * rewrite to a /maintenance route, because a rewrite cannot carry the 503 status in Next 16 and a
 * maintenance page must not depend on the app or the database being healthy.
 * Admin, health, webhooks and /.well-known keep working (routes.ts isMaintenanceExempt).
 */
import type { SecurityConfig } from "./config";

export function isMaintenanceOn(config: SecurityConfig): boolean {
  return config.maintenance.enabled;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Plain, house-toned page: ivory-lime ground, ink text, wine rule; system serif (no font requests). */
export function maintenanceHtml(options: { retryAfterSeconds: number; requestId: string }): string {
  const hours = Math.max(1, Math.round(options.retryAfterSeconds / 3600));
  const back = hours === 1 ? "within the hour" : `in about ${hours} hours`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>ASTITVA · Briefly closed</title>
<style>
html{background:#F3ECDF;color:#1E1719}
body{margin:0;min-height:100vh;display:grid;place-items:center;font:400 18px/1.6 "Iowan Old Style",Georgia,serif;padding:24px}
main{max-width:34rem}
h1{font-weight:400;font-size:2rem;line-height:1.2;margin:0 0 16px}
hr{border:0;border-top:1px solid #3B0E24;width:48px;margin:0 0 24px}
p{margin:0 0 12px}
small{display:block;margin-top:32px;font:400 14px/1.5 system-ui,sans-serif;color:#5B3A24}
</style>
</head>
<body>
<main>
<hr>
<h1>The house is briefly closed.</h1>
<p>We are carrying out planned work and expect to be back ${back}.</p>
<p>Orders, payments and certificates are safe. Certificate keys remain published for independent verification.</p>
<small>Reference ${escapeHtml(options.requestId)}</small>
</main>
</body>
</html>`;
}

/** RFC 9457 problem body for API callers (§9 error format; send as application/problem+json). */
export function maintenanceProblem(requestId: string): string {
  return JSON.stringify({
    type: "about:blank",
    title: "Service unavailable",
    status: 503,
    code: "MAINTENANCE",
    detail: "The service is briefly unavailable for planned maintenance.",
    requestId,
  });
}
