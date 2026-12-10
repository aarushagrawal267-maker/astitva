"use client";
/**
 * One listing surface for Collections, /collections/all and Search (§3.3.2): filters, the count,
 * Hang or Compare, the empty states and Load more. Client island: it reads the query string with
 * useSearchParams, so the page around it prerenders statically. Render it inside <Suspense> with
 * <ListingBody searchParams={{}}> as the fallback: the static HTML then holds the unfiltered listing,
 * and the browser applies the query string. Reads the demo content layer.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Piece } from "@/content/types";
import { REGION_TBC, getCrafts, getMakers } from "@/content";
import { Filters } from "./filters";
import { CompareGrid, HangGrid, LoadMore, type Lookups } from "./grids";
import { NoMatches } from "./empty-states";
import { ResultCount } from "./result-count";
import { KINDS, PAGE_SIZE, PRICE_BANDS, SHOW_CAP, activeFilters, applyListing, buildHang, hrefWith, inPriceBand, isRefined, paramsFromSearch, parseListingQuery } from "./listing";

export interface ListingViewProps {
  pieces: Piece[];
  path: string;
  /** Hang is allowed only on a curated collection; any refinement switches to Compare. */
  allowHang?: boolean;
  extendedFilters?: boolean;
  hidden?: Record<string, string> | undefined;
}

type Params = Record<string, string | string[] | undefined>;

/** The listing for the query string of the current URL. */
export function ListingView(props: ListingViewProps) {
  return <ListingBody {...props} searchParams={paramsFromSearch(useSearchParams())} />;
}

/** The listing for a given query (no hooks; `{}` renders the unfiltered listing). */
export function ListingBody({ pieces, searchParams, path, allowHang = false, extendedFilters = false, hidden }: ListingViewProps & { searchParams: Params }) {
  const [crafts, makers] = [getCrafts(), getMakers()];
  const lookups: Lookups = { crafts: new Map(crafts.map((c) => [c.slug, c])), makers: new Map(makers.map((m) => [m.slug, m])) };
  const q = parseListingQuery(searchParams);
  const refined = isRefined(q);
  // The house's own pieces (the founder's photographs, not demonstrations) lead the house order; the
  // sort is stable, so the catalogue order holds within each group and ties in other sorts keep it too.
  const ordered = [...pieces].sort((a, b) => Number(a.isDemo) - Number(b.isDemo));
  const result = applyListing(ordered, q, lookups);
  const mode = allowHang && !refined ? "hang" : "compare";

  const present = new Set(pieces.map((p) => p.craftSlug));
  const craftOptions = crafts.filter((c) => present.has(c.slug));
  const priceBands = PRICE_BANDS.filter((b) => !b.legacy && pieces.some((p) => inPriceBand(p, b)));
  const kinds = KINDS.filter((k) => pieces.some((p) => p.edition.kind === k.key));
  const regions = [...new Set(craftOptions.map((c) => c.region))].filter((r) => r !== REGION_TBC).sort();
  const materials = [...new Set(pieces.flatMap((p) => p.materials))].sort();
  const makerOptions = makers.filter((m) => pieces.some((p) => p.makerSlug === m.slug));
  const removeKey = (key: string) => hrefWith(path, searchParams, key === "kind" ? { kind: null, private: null, show: null } : { [key]: null, show: null });
  const clearHref = hidden?.q ? `${path}?q=${encodeURIComponent(hidden.q)}` : path;
  const nextShow = Math.min(SHOW_CAP, q.show + PAGE_SIZE);
  const stateKey = JSON.stringify(searchParams);
  const active = activeFilters(q, lookups);

  return (
    <div className="cat-listing" data-mode={mode}>
      <div className="cat-toolbar">
        <Filters
          action={path}
          query={q}
          stateKey={stateKey}
          crafts={craftOptions}
          priceBands={priceBands}
          kinds={kinds}
          makers={makerOptions}
          regions={regions}
          materials={materials}
          extended={extendedFilters}
          hidden={hidden}
        />
        <div className="cat-status">
          <ResultCount shown={result.shown.length} total={result.total} />
          {active.length ? (
            <ul className="cat-chips" aria-label="Active filters">
              {active.map((f) => (
                <li key={f.key}>
                  <Link href={removeKey(f.key)} scroll={false} className="cat-chip" aria-label={`Remove ${f.label}`}>
                    <span>{f.label}</span>
                    <svg viewBox="0 0 12 12" width={10} height={10} aria-hidden="true">
                      <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.25" fill="none" />
                    </svg>
                  </Link>
                </li>
              ))}
              {active.length > 1 ? (
                <li>
                  <Link href={clearHref} scroll={false} className="cat-chip-clear">Clear all</Link>
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
      </div>
      {result.total === 0 ? (
        <NoMatches suggestions={result.suggestions} hrefWithout={removeKey} clearHref={clearHref} craftSlug={q.craft[0]} />
      ) : mode === "hang" ? (
        <HangGrid sets={buildHang(result.shown)} lookups={lookups} />
      ) : (
        <CompareGrid pieces={result.shown} lookups={lookups} />
      )}
      <LoadMore
        shown={result.shown.length}
        total={result.total}
        href={q.show >= SHOW_CAP ? null : hrefWith(path, searchParams, { show: String(nextShow) })}
      />
    </div>
  );
}
