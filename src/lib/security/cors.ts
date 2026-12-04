/**
 * CORS for public 3D files (§20.2A "CORS", §17.2 "Public 3D file hygiene"): GET and HEAD from the
 * site's own origins only, `Access-Control-Allow-Origin` echoing the allowed requesting origin,
 * `Range` allowed, long max-age, never credentials. Quick Look and Scene Viewer open file URLs
 * directly and need no CORS.
 *
 * On the app origin (/vendor/3d, local /media) the proxy answers with `corsHeadersFor`. In
 * production the files live on the PUBLIC R2 bucket behind `media.<domain>`; its bucket CORS
 * policy is `r2PublicBucketCorsRules`, applied by infrastructure (wrangler / dashboard).
 *
 * The certificate verify API and signing keys use `Access-Control-Allow-Origin: *` (§9); those
 * route handlers set it themselves.
 */
import type { SecurityConfig } from "./config";

export const CORS_MAX_AGE_SECONDS = 86_400;

export function isAllowedOrigin(config: SecurityConfig, origin: string | null): origin is string {
  return origin !== null && config.corsOrigins.includes(origin);
}

/** Response headers for a GET/HEAD from `origin`. Always `Vary: Origin` so caches key by origin. */
export function corsHeadersFor(config: SecurityConfig, origin: string | null): Record<string, string> {
  if (!isAllowedOrigin(config, origin)) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, ETag",
    Vary: "Origin",
  };
}

/** Preflight answer (OPTIONS). Null when the origin is not allowed (respond 403 without CORS headers). */
export function preflightHeadersFor(config: SecurityConfig, origin: string | null): Record<string, string> | null {
  if (!isAllowedOrigin(config, origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, HEAD",
    "Access-Control-Allow-Headers": "Range",
    "Access-Control-Max-Age": String(CORS_MAX_AGE_SECONDS),
    Vary: "Origin",
  };
}

/**
 * The PUBLIC bucket's CORS policy in Cloudflare R2's JSON shape. Preview deployments get their own
 * origins through CORS_ALLOWED_ORIGINS (R2 has no wildcard-subdomain origins).
 */
export function r2PublicBucketCorsRules(config: SecurityConfig) {
  return [
    {
      AllowedOrigins: config.corsOrigins,
      AllowedMethods: ["GET", "HEAD"],
      AllowedHeaders: ["Range"],
      ExposeHeaders: ["Content-Length", "Content-Range", "Accept-Ranges", "ETag"],
      MaxAgeSeconds: CORS_MAX_AGE_SECONDS,
    },
  ];
}
