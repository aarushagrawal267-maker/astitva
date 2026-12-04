import type { NextConfig } from "next";
import { version as packageVersion } from "./package.json";
// Relative imports only: next.config.ts is transpiled on its own, without the "@/" alias.
import { readSecurityConfig } from "./src/lib/security/config";
import { buildHeaderRules } from "./src/lib/security/static-headers";

/**
 * Security (§17.2, §20.2A): headers identical for every response (HSTS in production, nosniff,
 * Referrer-Policy, Permissions-Policy, COOP, noindex outside production) and the 3D/WebAssembly
 * content types and immutable caching come from `headers()` below. The per-request CSP, request ID,
 * maintenance mode and /lab gating are in src/proxy.ts. Values are read from the environment at
 * build time (Vercel builds per environment).
 */
const security = readSecurityConfig(process.env);

const commit = (process.env["VERCEL_GIT_COMMIT_SHA"] ?? process.env["GITHUB_SHA"] ?? "").slice(0, 7);
const appVersion = commit ? `${packageVersion}+${commit}` : packageVersion;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  env: {
    // Build metadata only (no secrets): /api/health, Sentry release, client Sentry environment.
    APP_VERSION: appVersion,
    NEXT_PUBLIC_APP_VERSION: appVersion,
    NEXT_PUBLIC_APP_ENV: security.appEnv,
  },
  async headers() {
    return buildHeaderRules(security);
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
