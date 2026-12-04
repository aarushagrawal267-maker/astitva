/**
 * `headers()` rules for next.config.ts (§17.2, §18 "3D delivery", §20.2A "Caching" and "Content
 * types"). Pure so it can be unit-tested; next.config.ts calls `buildHeaderRules(readSecurityConfig())`.
 *
 * Applies to every response Next serves, including files in public/ (e.g. the self-hosted
 * decoders under /vendor/3d) and the local media route (/media, dev/test stand-in for the R2 CDN).
 * In production the PUBLIC bucket serves media itself; its object metadata and CORS rules are set
 * by the storage adapter and by infrastructure (see cors.ts `r2PublicBucketCorsRules`).
 */
import type { SecurityConfig } from "./config";
import { baselineSecurityHeaders, type HeaderPair } from "./headers";

export type HeaderRule = { source: string; headers: HeaderPair[] };

/** Explicit content types for 3D and WebAssembly files (§20.2A). Never inferred by the browser. */
export const THREE_D_CONTENT_TYPES = {
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  usdz: "model/vnd.usdz+zip",
  ktx2: "image/ktx2",
  hdr: "image/vnd.radiance",
  wasm: "application/wasm",
} as const;

export const IMMUTABLE = "public, max-age=31536000, immutable";

/**
 * Paths whose bytes never change for a given URL:
 * - /vendor/3d/** : self-hosted Draco/Meshopt/Basis decoders under a versioned directory
 *   (e.g. /vendor/3d/basis-1.50/…, §20.2A "Same origin, versioned path"). A new decoder version
 *   is a new directory, never an overwrite.
 * - /media/m3d/** : content-hashed public 3D files (`m3d/<kind>/<16 hex>.<ext>`, §8.5).
 * - /demo/models/** and /lab/models/** : the demo GLBs and lab prototype models (public/). Their
 *   names are NOT content-hashed, so a re-rendered model must ship under a new file name (or a
 *   `?v=` query) to reach returning visitors; never overwrite one in place.
 */
export const IMMUTABLE_SOURCES = ["/vendor/3d/:path*", "/media/m3d/:path*", "/demo/models/:path*", "/lab/models/:path*"] as const;

export function buildHeaderRules(config: SecurityConfig): HeaderRule[] {
  const rules: HeaderRule[] = [{ source: "/:path*", headers: baselineSecurityHeaders(config) }];

  for (const [ext, type] of Object.entries(THREE_D_CONTENT_TYPES)) {
    const headers: HeaderPair[] = [{ key: "Content-Type", value: type }];
    // Model files are not pages (§18 "Model files carry X-Robots-Tag: noindex"); wasm is code.
    headers.push({ key: "X-Robots-Tag", value: "noindex" });
    rules.push({ source: `/:path*.${ext}`, headers });
  }

  for (const source of IMMUTABLE_SOURCES) {
    rules.push({
      source,
      headers: [
        { key: "Cache-Control", value: IMMUTABLE },
        // Range requests for large models (§18).
        { key: "Accept-Ranges", value: "bytes" },
        // Readable cross-origin (Quick Look / Scene Viewer open the URL directly; fetch() uses CORS,
        // answered per allowed origin by the proxy).
        { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
      ],
    });
  }
  return rules;
}
