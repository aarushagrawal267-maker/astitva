"use client";

import { useSyncExternalStore } from "react";
import { getPiece } from "@/content";

/** `maxQty` is what the house can make of this piece: 1 for a one-of-a-kind, the open places of an edition, else 5. */
export type BagLine = { slug: string; qty: number; title: string; priceMinor: number; maxQty: number };
export type Bag = { lines: BagLine[]; count: number; subtotalMinor: number; open: boolean };

const KEY = "astitva.bag.v1";
const MAX_QTY = 5;
type Raw = { slug: string; qty: number }[];

let raw: Raw = [];
let open = false;
let loaded = false;
let snapshot: Bag = build();
const listeners = new Set<() => void>();
const EMPTY: Bag = { lines: [], count: 0, subtotalMinor: 0, open: false };

/** How many of a piece one commission may hold. */
export function maxQtyFor(slug: string): number {
  const piece = getPiece(slug);
  if (!piece) return 0;
  if (piece.edition.kind === "ONE_OF_A_KIND") return 1;
  if (piece.edition.kind === "LIMITED" && piece.edition.size) {
    return Math.max(1, Math.min(MAX_QTY, piece.edition.size - (piece.edition.taken ?? 0)));
  }
  return MAX_QTY;
}

function build(): Bag {
  // Prices and titles come from the content layer (single source of truth); unknown slugs are dropped.
  const lines = raw.flatMap((l): BagLine[] => {
    const piece = getPiece(l.slug);
    if (!piece) return [];
    const maxQty = maxQtyFor(l.slug);
    return [{ slug: l.slug, qty: Math.min(l.qty, maxQty), title: piece.title, priceMinor: piece.price.amountMinor, maxQty }];
  });
  return {
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotalMinor: lines.reduce((n, l) => n + l.qty * l.priceMinor, 0),
    open,
  };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(parsed)) {
      raw = parsed.filter(
        (l): l is Raw[number] => typeof l?.slug === "string" && Number.isInteger(l?.qty) && l.qty > 0,
      );
    }
  } catch {
    raw = [];
  }
  snapshot = build();
}

function commit() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(raw));
  } catch {
    /* storage unavailable: keep in memory */
  }
  snapshot = build();
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  load();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useBag(): Bag {
  return useSyncExternalStore(subscribe, () => (load(), snapshot), () => EMPTY);
}

export function addToBag(slug: string, qty = 1): void {
  load();
  const existing = raw.find((l) => l.slug === slug);
  const max = maxQtyFor(slug);
  if (existing) existing.qty = Math.min(max, existing.qty + qty);
  else raw = [...raw, { slug, qty: Math.min(max, Math.max(1, qty)) }];
  raw = [...raw];
  open = true;
  commit();
}

export function setQty(slug: string, qty: number): void {
  load();
  raw = qty <= 0 ? raw.filter((l) => l.slug !== slug) : raw.map((l) => (l.slug === slug ? { ...l, qty: Math.min(maxQtyFor(slug), qty) } : l));
  commit();
}

export function removeFromBag(slug: string): void {
  setQty(slug, 0);
}

export function clearBag(): void {
  load();
  raw = [];
  commit();
}

export function setBagOpen(next: boolean): void {
  // Load first: committing before the bag was read would overwrite the stored pieces with nothing.
  load();
  if (open === next) return;
  open = next;
  commit();
}
