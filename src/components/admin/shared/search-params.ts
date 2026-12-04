/**
 * URL state for admin lists (§15.5: filters in the URL, shareable). Pure helpers, usable on the
 * server and the client. Every value read here is untrusted input: callers validate further with
 * Zod before it reaches a module query.
 */

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE = 10_000;

/** The first value of a query parameter, trimmed; undefined when absent or blank. */
export function firstParam(params: SearchParamsRecord, key: string): string | undefined {
  const raw = params[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 200) : undefined;
}

/** A 1-based page number; anything invalid becomes 1. */
export function parsePage(params: SearchParamsRecord, key = "page"): number {
  const value = Number.parseInt(firstParam(params, key) ?? "1", 10);
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.min(value, MAX_PAGE);
}

export type SortDirection = "asc" | "desc";
export interface SortState<K extends string> {
  key: K;
  dir: SortDirection;
}

/** `?sort=createdAt&dir=asc`, restricted to the allowed keys. */
export function parseSort<K extends string>(params: SearchParamsRecord, allowed: readonly K[], fallback: SortState<K>): SortState<K> {
  const key = firstParam(params, "sort");
  const dir = firstParam(params, "dir");
  const validKey = allowed.find((k) => k === key) ?? fallback.key;
  return { key: validKey, dir: dir === "asc" || dir === "desc" ? dir : fallback.dir };
}

/** A date in YYYY-MM-DD from the URL as a Date at the start (or end) of that UTC day. */
export function parseDateParam(params: SearchParamsRecord, key: string, edge: "start" | "end" = "start"): Date | undefined {
  const value = firstParam(params, key);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T${edge === "start" ? "00:00:00.000" : "23:59:59.999"}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * Builds a link to the same list with some parameters changed. `null` or `undefined` removes a
 * parameter. Changing anything other than `page` resets to page 1, so a filtered list never opens
 * on an empty page.
 */
export function hrefWith(pathname: string, params: SearchParamsRecord, changes: Record<string, string | number | null | undefined>): string {
  const next = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    const values = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
    for (const value of values) if (value !== "") next.append(key, value);
  }
  const changesPage = Object.keys(changes).some((k) => k !== "page" && k !== "cursor");
  if (changesPage && !("page" in changes)) next.delete("page");
  if (changesPage && !("cursor" in changes)) next.delete("cursor");
  for (const [key, value] of Object.entries(changes)) {
    next.delete(key);
    if (value !== null && value !== undefined && value !== "") next.set(key, String(value));
  }
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}
