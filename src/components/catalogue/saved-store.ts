"use client";

/**
 * Saved pieces (§5B.6) live in this browser's localStorage in the frontend-only preview.
 * One external store shared by the Save buttons and the account's saved list, so a save on one
 * page shows everywhere (including other tabs, through the "storage" event). Before hydration and
 * on the server the snapshot is null ("not read yet").
 */
import { useSyncExternalStore } from "react";

export const SAVED_STORAGE_KEY = "astitva.saved";

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedSlugs: readonly string[] = [];

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SAVED_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Accepts the current string list and the older `{ slug, title }` objects; anything else is dropped. */
function parse(raw: string | null): readonly string[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item: unknown) =>
      typeof item === "string"
        ? [item]
        : item && typeof item === "object" && typeof (item as { slug?: unknown }).slug === "string"
          ? [(item as { slug: string }).slug]
          : [],
    );
  } catch {
    return [];
  }
}

function snapshot(): readonly string[] {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSlugs = parse(raw);
  }
  return cachedSlugs;
}

function notify() {
  for (const listener of listeners) listener();
}

function onStorage(e: StorageEvent) {
  if (e.key === null || e.key === SAVED_STORAGE_KEY) notify();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** The saved slugs, or null before the browser's list has been read (server render and hydration). */
export function useSavedSlugs(): readonly string[] | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

export function writeSavedSlugs(slugs: readonly string[]): void {
  try {
    window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    /* storage unavailable: nothing persists in this browser */
  }
  notify();
}

export function toggleSaved(slug: string): void {
  const current = snapshot();
  writeSavedSlugs(current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug]);
}
