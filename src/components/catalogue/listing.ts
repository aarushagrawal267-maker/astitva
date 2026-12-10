/**
 * Pure listing logic for Collections, Search, Craft and Artisan grids (§3.3.2, §5B.6): filter set,
 * sort, load-more window and the server-built Hang rows. No I/O; callers pass content-layer data.
 */
import type { Craft, Maker, Piece } from "@/content/types";

export type SortKey = "house" | "newest" | "price-asc" | "price-desc" | "making";
export const SORTS: { key: SortKey; label: string }[] = [
  { key: "house", label: "House order" },
  { key: "newest", label: "Newest to the house" },
  { key: "price-asc", label: "Price low to high" },
  { key: "price-desc", label: "Price high to low" },
  { key: "making", label: "Shortest making time" },
];

export type PriceBand = { key: string; label: string; min: number; max: number; /** Accepted in links, not offered. */ legacy?: boolean };
export const PRICE_BANDS: readonly PriceBand[] = [
  { key: "u10", label: "Under ₹10,000", min: 0, max: 10_000 },
  { key: "10-25", label: "₹10,000 to ₹25,000", min: 10_000, max: 25_000 },
  { key: "25-75", label: "₹25,000 to ₹75,000", min: 25_000, max: 75_000 },
  { key: "75-200", label: "₹75,000 to ₹2,00,000", min: 75_000, max: 200_000 },
  { key: "o200", label: "Over ₹2,00,000", min: 200_000, max: Infinity },
  { key: "u25", label: "Under ₹25,000", min: 0, max: 25_000, legacy: true },
];

/** True when a piece falls in a price band (major units). */
export function inPriceBand(p: Piece, b: PriceBand): boolean {
  const v = p.price.amountMinor / 100;
  return v >= b.min && v < b.max;
}

export const SIZE_BANDS = [
  { key: "tabletop", label: "Tabletop, under 30 cm", min: 0, max: 30 },
  { key: "mid", label: "Mid, 30 to 60 cm", min: 30, max: 60 },
  { key: "statement", label: "Statement, over 60 cm", min: 60, max: Infinity },
] as const;

export const MAKING_BANDS = [
  { key: "6", label: "Within 6 weeks", max: 6 },
  { key: "12", label: "Within 12 weeks", max: 12 },
  { key: "any", label: "Worth the wait, any time", max: Infinity },
] as const;

export const KINDS = [
  { key: "OPEN", label: "Made to order" },
  { key: "LIMITED", label: "Limited edition" },
  { key: "ONE_OF_A_KIND", label: "One of a kind" },
] as const;

export const PAGE_SIZE = 24;
export const SHOW_CAP = 96;

export type ListingQuery = {
  craft: string[];
  kind: string[];
  includePrivate: boolean;
  price: string[];
  size: string[];
  making: string | null;
  viewable3d: boolean;
  region: string[];
  material: string[];
  maker: string[];
  sort: SortKey;
  show: number;
};

type Params = Record<string, string | string[] | undefined>;
const list = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]).filter(Boolean);
const one = (v: string | string[] | undefined) => list(v)[0] ?? null;

export function parseListingQuery(sp: Params): ListingQuery {
  const sort = one(sp.sort);
  const show = Number(one(sp.show) ?? PAGE_SIZE);
  return {
    craft: list(sp.craft),
    kind: list(sp.kind),
    includePrivate: one(sp.private) === "1",
    price: list(sp.price),
    size: list(sp.size),
    making: one(sp.making),
    viewable3d: one(sp.view3d) === "1",
    region: list(sp.region),
    material: list(sp.material),
    maker: list(sp.maker),
    sort: SORTS.some((s) => s.key === sort) ? (sort as SortKey) : "house",
    show: Number.isFinite(show) ? Math.min(SHOW_CAP, Math.max(PAGE_SIZE, Math.ceil(show / PAGE_SIZE) * PAGE_SIZE)) : PAGE_SIZE,
  };
}

/** True when any filter or a non-house sort is active: the listing is then in Compare mode. */
export function isRefined(q: ListingQuery): boolean {
  return (
    q.sort !== "house" ||
    q.includePrivate ||
    q.viewable3d ||
    q.making !== null ||
    [q.craft, q.kind, q.price, q.size, q.region, q.material, q.maker].some((a) => a.length > 0)
  );
}

export function isInPrivateCollection(p: Piece): boolean {
  const { kind, size, taken = 0 } = p.edition;
  if (kind === "ONE_OF_A_KIND") return taken >= 1;
  if (kind === "LIMITED" && size !== undefined) return taken >= size;
  return false;
}

export function media3d(p: Piece): "3D" | "360°" | null {
  if (p.model) return "3D";
  if (p.images.spin.length > 0) return "360°";
  return null;
}

type Ctx = { crafts: Map<string, Craft>; makers: Map<string, Maker> };

function matchers(q: ListingQuery, ctx: Ctx): { key: string; label: string; test: (p: Piece) => boolean }[] {
  const out: { key: string; label: string; test: (p: Piece) => boolean }[] = [];
  if (q.craft.length) out.push({ key: "craft", label: q.craft.map((c) => ctx.crafts.get(c)?.name ?? c).join(", "), test: (p) => q.craft.includes(p.craftSlug) });
  if (q.kind.length) out.push({ key: "kind", label: q.kind.map((k) => KINDS.find((x) => x.key === k)?.label ?? k).join(", "), test: (p) => q.kind.includes(p.edition.kind) });
  if (q.price.length) {
    const bands = PRICE_BANDS.filter((b) => q.price.includes(b.key));
    out.push({ key: "price", label: bands.map((b) => b.label).join(", "), test: (p) => bands.some((b) => inPriceBand(p, b)) });
  }
  if (q.size.length) {
    const bands = SIZE_BANDS.filter((b) => q.size.includes(b.key));
    out.push({ key: "size", label: bands.map((b) => b.label).join(", "), test: (p) => bands.some((b) => p.dimensionsCm.h >= b.min && p.dimensionsCm.h < b.max) });
  }
  if (q.making) {
    const band = MAKING_BANDS.find((b) => b.key === q.making);
    if (band && band.max !== Infinity) out.push({ key: "making", label: band.label, test: (p) => p.leadWeeks[1] <= band.max });
  }
  if (q.viewable3d) out.push({ key: "view3d", label: "Can be viewed in 3D", test: (p) => media3d(p) !== null });
  if (q.region.length) out.push({ key: "region", label: q.region.join(", "), test: (p) => !ctx.makers.get(p.makerSlug)?.isHouseWorkshop && q.region.includes(ctx.crafts.get(p.craftSlug)?.region ?? "") });
  if (q.material.length) out.push({ key: "material", label: q.material.join(", "), test: (p) => p.materials.some((m) => q.material.includes(m)) });
  if (q.maker.length) out.push({ key: "maker", label: q.maker.map((m) => ctx.makers.get(m)?.label ?? m).join(", "), test: (p) => q.maker.includes(p.makerSlug) });
  return out;
}

/** The active filters, one per key, with a short label: the removable chips above the grid. */
export function activeFilters(q: ListingQuery, ctx: Ctx): { key: string; label: string }[] {
  const out = matchers(q, ctx).map(({ key, label }) => ({ key, label }));
  if (q.includePrivate && !q.kind.length) out.push({ key: "private", label: "Including private collections" });
  return out;
}

export type Suggestion = { key: string; label: string; count: number };

export type ListingResult = { pieces: Piece[]; total: number; shown: Piece[]; suggestions: Suggestion[] };

export function applyListing(all: Piece[], q: ListingQuery, ctx: Ctx): ListingResult {
  const ms = matchers(q, ctx);
  const base = q.includePrivate || !isRefined(q) ? all : all.filter((p) => !isInPrivateCollection(p));
  const pieces = base.filter((p) => ms.every((m) => m.test(p)));
  const order = new Map(all.map((p, i) => [p.slug, i]));
  const sorted = [...pieces].sort((a, b) => {
    switch (q.sort) {
      case "newest": return (order.get(b.slug) ?? 0) - (order.get(a.slug) ?? 0);
      case "price-asc": return a.price.amountMinor - b.price.amountMinor;
      case "price-desc": return b.price.amountMinor - a.price.amountMinor;
      case "making": return a.leadWeeks[1] - b.leadWeeks[1];
      default: return 0;
    }
  });
  // One suggestion per active filter: how many pieces appear if that one filter is removed.
  const suggestions =
    sorted.length === 0
      ? ms.map((m) => ({ key: m.key, label: m.label, count: base.filter((p) => ms.every((o) => o === m || o.test(p))).length }))
      : [];
  return { pieces: sorted, total: sorted.length, shown: sorted.slice(0, q.show), suggestions };
}

/** URLSearchParams (useSearchParams in a client island) as the record the helpers above read. */
export function paramsFromSearch(search: Pick<URLSearchParams, "forEach"> | null | undefined): Params {
  const out: Params = {};
  search?.forEach((value, key) => {
    const prev = out[key];
    out[key] = prev === undefined ? value : Array.isArray(prev) ? [...prev, value] : [prev, value];
  });
  return out;
}

/** Builds a URL from the current query with keys removed (null) or replaced. */
export function hrefWith(path: string, sp: Params, changes: Record<string, string | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const x of list(v)) if (!(k in changes)) u.append(k, x);
  for (const [k, v] of Object.entries(changes)) if (v !== null) u.set(k, v);
  const s = u.toString();
  return s ? `${path}?${s}` : path;
}

/* ------------------------------------------------------------------ Hang (§5B.6) */

export type HangRow = { kind: "A" | "B" | "C" | "single"; pieces: Piece[] };
export type HangSet = { rows: HangRow[]; makerSlug: string | null };

const ROW_SIZE = { A: 4, B: 5, C: 3 } as const;

/** Rows for a run of pieces: sets of 12 run A B C; leftovers never leave empty cells. */
function rowsFor(pieces: Piece[]): HangRow[] {
  const rows: HangRow[] = [];
  let i = 0;
  const take = (kind: "A" | "B" | "C" | "single", n: number) => {
    rows.push({ kind, pieces: pieces.slice(i, i + n) });
    i += n;
  };
  while (pieces.length - i >= 12) { take("A", 4); take("B", 5); take("C", 3); }
  let rest = pieces.length - i;
  if (rest === 1) take("single", 1);
  else if (rest > 0) {
    // Greedy over B (5), A (4), C (3) so every row is full; 2 pieces read as a C row of 2+...
    const plan: ("A" | "B" | "C")[] = [];
    const solve = (r: number): boolean => {
      if (r === 0) return true;
      for (const k of ["B", "A", "C"] as const) {
        if (r >= ROW_SIZE[k]) { plan.push(k); if (solve(r - ROW_SIZE[k])) return true; plan.pop(); }
      }
      return false;
    };
    if (solve(rest)) for (const k of plan) take(k, ROW_SIZE[k]);
    else { take("C", rest); rest = 0; } // 2 pieces: a short C row
  }
  return rows;
}

export function buildHang(pieces: Piece[]): HangSet[] {
  const sets: HangSet[] = [];
  const seenMakers = new Set<string>();
  for (let i = 0; i < pieces.length; i += 12) {
    const chunk = pieces.slice(i, i + 12);
    const isLastPartial = chunk.length < 12 && i > 0;
    const rows = rowsFor(chunk);
    const maker = chunk.map((p) => p.makerSlug).find((m) => !seenMakers.has(m)) ?? null;
    if (maker) seenMakers.add(maker);
    sets.push({ rows, makerSlug: isLastPartial ? null : maker });
  }
  return sets;
}
