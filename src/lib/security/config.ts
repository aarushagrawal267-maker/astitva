/**
 * Security configuration read from the environment (§17, §20.5). Pure: takes an env record so the
 * proxy, next.config.ts and tests share one parser. No `server-only` import because next.config.ts
 * and src/proxy.ts load it outside the React server graph; it never reads a secret value, only
 * whether optional providers are configured and the public origins they use.
 *
 * Boot-time validation of the full environment (fail fast in production) lives in
 * src/server/core/env.ts; this module only derives what headers need, and never throws.
 */

export type AppEnv = "local" | "test" | "preview" | "staging" | "production";
const APP_ENVS: readonly AppEnv[] = ["local", "test", "preview", "staging", "production"];

export type EnvSource = Readonly<Record<string, string | undefined>>;

export type SentryEndpoints = {
  /** Origin events are posted to, for `connect-src`. */
  ingestOrigin: string;
  /** Sentry's CSP report endpoint (report-uri / Reporting-Endpoints). */
  cspReportUrl: string;
};

export type SecurityConfig = {
  appEnv: AppEnv;
  isProduction: boolean;
  /** `next dev`: React needs 'unsafe-eval' for its debugging features. */
  isDevServer: boolean;
  /** Origin of APP_URL, e.g. https://astitva.example */
  appOrigin: string;
  /** APP_URL is https: enables upgrade-insecure-requests. Never on http://localhost (e2e). */
  isHttps: boolean;
  /** PUBLIC_MEDIA_BASE_URL origin when it differs from the app origin (R2 CDN), else null. */
  mediaOrigin: string | null;
  /** Origins allowed to fetch public 3D files cross-origin (CORS, §20.2A). Always includes appOrigin. */
  corsOrigins: string[];
  /** Browser-side Sentry (NEXT_PUBLIC_SENTRY_DSN) endpoints, or null when not configured. */
  sentryBrowser: SentryEndpoints | null;
  /** Where CSP violation reports go (§17.2): browser DSN, else server DSN, else none. */
  cspReportUrl: string | null;
  turnstile: boolean;
  razorpay: boolean;
  stripe: boolean;
  hstsPreload: boolean;
  maintenance: { enabled: boolean; retryAfterSeconds: number };
  /** Allow staging/preview /lab in non-production; /lab 404s in production (§21.2). */
  labEnabled: boolean;
  /**
   * BACKEND_ENABLED=1: the full build (sessions, database, per-user dynamic routes). Off (the default)
   * is FRONTEND-ONLY MODE (docs/build/BUILD_BRIEF.md): no sign-in redirects in the proxy and no
   * nonce CSP, because no route renders per request yet (see routes.ts `documentScriptMode`).
   */
  backendEnabled: boolean;
};

const blank = (v: string | undefined): string | undefined => {
  if (v === undefined) return undefined;
  // `.env` values may carry an inline "# comment" (see .env.example).
  const t = v.split(" #")[0]?.trim() ?? "";
  return t === "" ? undefined : t;
};

const truthy = (v: string | undefined): boolean => {
  const b = blank(v)?.toLowerCase();
  return b === "1" || b === "true" || b === "yes" || b === "on";
};

export function originOf(url: string | undefined): string | null {
  const b = blank(url);
  if (!b) return null;
  try {
    const u = new URL(b);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.origin;
  } catch {
    return null;
  }
}

/**
 * Sentry DSN `https://<publicKey>@<host>/<projectId>` -> ingest origin and the CSP report URL
 * (`/api/<projectId>/security/?sentry_key=<publicKey>`). The public key is not a secret: it is
 * shipped to every browser by design.
 */
export function parseSentryDsn(dsn: string | undefined, environment: string): SentryEndpoints | null {
  const b = blank(dsn);
  if (!b) return null;
  try {
    const u = new URL(b);
    const projectId = u.pathname.replace(/^\/+|\/+$/g, "").split("/").pop();
    if (u.protocol !== "https:" || !u.username || !projectId || !/^\d+$/.test(projectId)) return null;
    const report = new URL(`/api/${projectId}/security/`, u.origin);
    report.searchParams.set("sentry_key", u.username);
    report.searchParams.set("sentry_environment", environment);
    return { ingestOrigin: u.origin, cspReportUrl: report.toString() };
  } catch {
    return null;
  }
}

export function readSecurityConfig(env: EnvSource = process.env): SecurityConfig {
  const rawAppEnv = blank(env["APP_ENV"]);
  const appEnv: AppEnv = APP_ENVS.includes(rawAppEnv as AppEnv) ? (rawAppEnv as AppEnv) : "local";
  const isProduction = appEnv === "production";
  const appOrigin = originOf(env["APP_URL"]) ?? "http://localhost:3000";
  const media = originOf(env["PUBLIC_MEDIA_BASE_URL"]);

  const corsOrigins = new Set<string>([appOrigin]);
  for (const o of (blank(env["CORS_ALLOWED_ORIGINS"]) ?? "").split(",")) {
    const origin = originOf(o.trim());
    if (origin) corsOrigins.add(origin);
  }
  // Vercel preview deployments: the deployment and branch URLs (hosts without scheme).
  for (const key of ["VERCEL_URL", "VERCEL_BRANCH_URL"]) {
    const host = blank(env[key]);
    if (host && !isProduction) {
      const origin = originOf(`https://${host}`);
      if (origin) corsOrigins.add(origin);
    }
  }

  const sentryBrowser = parseSentryDsn(env["NEXT_PUBLIC_SENTRY_DSN"], appEnv);
  const sentryServer = parseSentryDsn(env["SENTRY_DSN"], appEnv);

  const retry = Number.parseInt(blank(env["MAINTENANCE_RETRY_AFTER"]) ?? "", 10);

  return {
    appEnv,
    isProduction,
    isDevServer: env["NODE_ENV"] === "development",
    appOrigin,
    isHttps: appOrigin.startsWith("https://"),
    mediaOrigin: media && media !== appOrigin ? media : null,
    corsOrigins: [...corsOrigins],
    sentryBrowser,
    cspReportUrl: (sentryBrowser ?? sentryServer)?.cspReportUrl ?? null,
    turnstile: Boolean(blank(env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"])),
    // Payment providers are enabled only when their keys are set (build brief: never call real
    // endpoints without keys). The built-in test gateway is same-origin and needs nothing here.
    razorpay: Boolean(blank(env["RAZORPAY_KEY_ID"]) || blank(env["NEXT_PUBLIC_RAZORPAY_KEY_ID"])),
    stripe: Boolean(blank(env["STRIPE_SECRET_KEY"]) || blank(env["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"])),
    hstsPreload: truthy(env["HSTS_PRELOAD"]),
    maintenance: {
      enabled: truthy(env["MAINTENANCE_MODE"]),
      retryAfterSeconds: Number.isFinite(retry) && retry > 0 ? Math.min(retry, 86_400) : 3600,
    },
    labEnabled: !isProduction,
    backendEnabled: truthy(env["BACKEND_ENABLED"]),
  };
}
