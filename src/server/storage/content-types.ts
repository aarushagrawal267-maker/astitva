// Content types for every file extension the storage layer writes (§20.2A). Types are set
// explicitly on write and on every response, never inferred by the browser: with
// `X-Content-Type-Options: nosniff` a wrong type fails instead of guessing.
// No server-only import: this table is pure data and is safe anywhere.

export const CONTENT_TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  pdf: "application/pdf",
  glb: "model/gltf-binary",
  usdz: "model/vnd.usdz+zip",
  ktx2: "image/ktx2",
  hdr: "image/vnd.radiance",
  zip: "application/zip",
} as const;

export type StoredExtension = keyof typeof CONTENT_TYPES;

export function contentTypeForExtension(ext: string): string | null {
  return Object.hasOwn(CONTENT_TYPES, ext) ? CONTENT_TYPES[ext as StoredExtension] : null;
}

export function contentTypeForKey(key: string): string | null {
  const dot = key.lastIndexOf(".");
  if (dot < 0) return null;
  return contentTypeForExtension(key.slice(dot + 1));
}

/** Public files have content-hashed names, so they never change: cache them for a year. */
export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
/** Private files are served only through short-lived URLs and must never be cached by shared caches. */
export const PRIVATE_CACHE_CONTROL = "private, no-store";

/** RFC 6266 attachment header with an ASCII fallback and an RFC 5987 UTF-8 name. */
export function contentDisposition(downloadName: string): string {
  const ascii = downloadName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`;
}
