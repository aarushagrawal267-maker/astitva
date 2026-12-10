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

/**
 * Static export for GitHub Pages (`pnpm build:pages`, STATIC_EXPORT=1): plain files in out/, served
 * under /astitva (PAGES_BASE_PATH overrides it; "" for a root domain). FRONTEND-ONLY MODE needs no
 * server: every page reads the demo content layer at build time and query strings in the browser.
 *
 * Differences from the server build (docs: static-exports.md, basePath.md, cacheComponents.md):
 * - Cache Components and Partial Prefetching are not supported with `output: "export"`; both are off.
 * - No headers(), rewrites or proxy: a static host cannot run them (no per-request CSP here).
 * - `pageExtensions: ["tsx"]` leaves out every `.ts` convention file: the proxy (src/proxy.ts), the
 *   server instrumentation, robots.ts and the Route Handlers (api/*, .well-known/*, media/*), none of
 *   which can be exported. Pages, layouts and the other UI conventions are all .tsx. It also leaves out
 *   the internal /lab prototype pages (page.lab.tsx); build-pages.mjs removes the public/lab assets.
 * - Raw file URLs and plain <a>/<form> targets get the base path from NEXT_PUBLIC_BASE_PATH
 *   (src/lib/asset.ts); next/link and the router add it themselves.
 */
const isStaticExport = process.env["STATIC_EXPORT"] === "1";
const basePath = isStaticExport ? (process.env["PAGES_BASE_PATH"] ?? "/astitva").replace(/\/+$/, "") : "";
/** Public URL of the export, for absolute canonical/Open Graph URLs (PAGES_ORIGIN overrides the host). */
const siteUrl = isStaticExport ? `${(process.env["PAGES_ORIGIN"] ?? "https://aarushagrawal267-maker.github.io").replace(/\/+$/, "")}${basePath}/` : "";

const serverOnly: NextConfig = {
  // The /lab prototype pages are named page.lab.tsx so that only the server build routes them (the proxy
  // gates them in production); the static export's ["tsx"] leaves them, and their client chunks, out.
  pageExtensions: ["tsx", "ts", "jsx", "js", "lab.tsx"],
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return buildHeaderRules(security);
  },
};

const staticExport: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  pageExtensions: ["tsx"],
  cacheComponents: false,
  partialPrefetching: false,
};

const nextConfig: NextConfig = {
  ...(isStaticExport ? staticExport : serverOnly),
  poweredByHeader: false,
  env: {
    // Build metadata only (no secrets): /api/health, Sentry release, client Sentry environment.
    APP_VERSION: appVersion,
    NEXT_PUBLIC_APP_VERSION: appVersion,
    NEXT_PUBLIC_APP_ENV: security.appEnv,
    // Static export only (empty otherwise): read by src/lib/asset.ts and components/provenance/routes.ts.
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_TRAILING_SLASH: isStaticExport ? "1" : "",
    NEXT_PUBLIC_STATIC_EXPORT: isStaticExport ? "1" : "",
    NEXT_PUBLIC_SITE_URL: siteUrl,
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
