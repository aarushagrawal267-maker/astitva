"use client";

import { useSyncExternalStore } from "react";

/**
 * Commissions placed in this browser, so "Track this commission" can find a reference written on the
 * Commission Letter. Only the reference, date, pieces and total are kept: no name, address, email or
 * phone, and never any payment data.
 */
export type SavedCommission = {
  ref: string;
  placedAt: string;
  pieces: { slug: string; title: string; qty: number }[];
  totalMinor: number;
};

const KEY = "astitva.commissions.v1";
const EMPTY: SavedCommission[] = [];
let cache: SavedCommission[] | null = null;
const listeners = new Set<() => void>();

function read(): SavedCommission[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed)
      ? parsed.filter((c): c is SavedCommission => typeof c?.ref === "string" && Array.isArray(c?.pieces))
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

export function saveCommission(record: SavedCommission): void {
  cache = [record, ...read().filter((c) => c.ref !== record.ref)].slice(0, 20);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage unavailable: keep in memory for this visit */
  }
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useSavedCommissions(): SavedCommission[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** A new commission reference: AST- and six letters or digits (no 0/O or 1/I to misread). */
export function newCommissionRef(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `AST-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")}`;
}
