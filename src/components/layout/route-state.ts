"use client";

/**
 * Shell-wide client state that must not make the static shell dynamic.
 *
 * The current pathname is published here by <RouteEffects> (the only component that calls
 * usePathname, inside its own Suspense boundary) so the header and menus can mark aria-current without
 * suspending the prerendered shell (Cache Components: URL hooks outside Suspense block prerendering).
 * On the server and before hydration the value is null and nothing is marked current.
 */
import { useSyncExternalStore } from "react";
import type { NavLink } from "./types";

let currentPathname: string | null = null;
const listeners = new Set<() => void>();

/** "/crafts/dhokra/" and "/crafts/dhokra" are one page (the static export uses trailing slashes). */
export function normalizePathname(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
}

export function publishPathname(raw: string): void {
  const pathname = normalizePathname(raw);
  if (pathname === currentPathname) return;
  currentPathname = pathname;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCurrentPathname(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => currentPathname,
    () => null,
  );
}

/** Exact match, or a prefix match on a path boundary when the link asks for it. */
export function isCurrentPath(pathname: string | null, href: string, matchPrefix = false): boolean {
  if (!pathname) return false;
  const path = normalizePathname(href.split(/[?#]/)[0] ?? href);
  if (pathname === path) return true;
  if (!matchPrefix || path === "/") return false;
  return pathname.startsWith(path.endsWith("/") ? path : `${path}/`);
}

/** A link to a part of a page ("/collections#crafts") is never the current page; its page link is. */
export function linkIsCurrent(pathname: string | null, link: Pick<NavLink, "href" | "matchPrefix">): boolean {
  if (link.href.includes("#")) return false;
  return isCurrentPath(pathname, link.href, link.matchPrefix ?? false);
}

/** Events the shell components exchange without a shared provider. */
export const SHELL_EVENTS = {
  /** Fired after a client navigation changes the pathname. */
  routeChange: "astitva:route-change",
  /** Reopens the cookie consent panel (footer "Cookie settings"). */
  openConsent: "astitva:consent-open",
  /** Fired with the visitor's consent choice in `detail`. */
  consent: "astitva:consent",
} as const;
