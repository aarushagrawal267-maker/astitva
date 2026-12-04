/**
 * Base-path helpers for raw URLs (files under public/ and plain <a>/<form> targets).
 *
 * next/link, next/navigation and next/font apply `basePath` themselves; a raw string in an <img src>,
 * a GLB URL, a spin frame, a decoder path, an <a href> or a <form action> does not. The static export
 * for GitHub Pages is served under /astitva (next.config.ts, STATIC_EXPORT=1), which sets
 * NEXT_PUBLIC_BASE_PATH (and NEXT_PUBLIC_TRAILING_SLASH) at build time; the normal build leaves them
 * empty, so these helpers are no-ops there.
 *
 * Both helpers are idempotent: a path that already carries the base path is returned unchanged, so a
 * URL prefixed in the content layer can pass through a component that prefixes again.
 */
export const BASE_PATH: string = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const TRAILING_SLASH = process.env.NEXT_PUBLIC_TRAILING_SLASH === "1";

function hasBase(path: string): boolean {
  if (!BASE_PATH || !path.startsWith(BASE_PATH)) return false;
  const next = path.charAt(BASE_PATH.length);
  return next === "" || next === "/" || next === "?" || next === "#";
}

function isRootRelative(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//");
}

/** A file under public/ with the base path, e.g. asset("/demo/models/dhokra-horse.glb"). */
export function asset(path: string): string {
  if (!BASE_PATH || !isRootRelative(path) || hasBase(path)) return path;
  return `${BASE_PATH}${path}`;
}

/**
 * A page URL for a plain <a href> or <form action> ("/verify", "/piece/x?y=1#z"): the base path, plus
 * the trailing slash the static export's pages live at (so the static host does not redirect).
 * Prefer next/link for in-app links; it does both itself.
 */
export function withBasePath(path: string): string {
  if (!isRootRelative(path)) return path;
  let out = asset(path);
  if (TRAILING_SLASH) {
    const cut = out.search(/[?#]/);
    const pathname = cut < 0 ? out : out.slice(0, cut);
    const rest = cut < 0 ? "" : out.slice(cut);
    const last = pathname.slice(pathname.lastIndexOf("/") + 1);
    if (!pathname.endsWith("/") && !last.includes(".")) out = `${pathname}/${rest}`;
  }
  return out;
}

/** The app path of a URL that may carry the base path ("/astitva/demo/x" → "/demo/x"). */
export function stripBasePath(path: string): string {
  if (!hasBase(path)) return path;
  return path.slice(BASE_PATH.length) || "/";
}

/** True for a demonstration file under public/demo/, with or without the base path. */
export function isDemoAsset(path: string | undefined): boolean {
  return Boolean(path && stripBasePath(path).startsWith("/demo/"));
}
