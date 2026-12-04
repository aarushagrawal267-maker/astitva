/**
 * One listing surface for Collections, /collections/all and Search (§3.3.2): filters, the count,
 * Hang or Compare, the empty states and Load more. Server Component; reads the demo content layer.
 */
import type { Piece } from "@/content/types";
import { getCrafts, getMakers } from "@/content";
import { Filters } from "./filters";
import { CompareGrid, HangGrid, LoadMore, type Lookups } from "./grids";
import { NoMatches } from "./empty-states";
import { ResultCount } from "./result-count";
import { PAGE_SIZE, SHOW_CAP, applyListing, buildHang, hrefWith, isRefined, parseListingQuery } from "./listing";

type Params = Record<string, string | string[] | undefined>;

export interface ListingViewProps {
  pieces: Piece[];
  searchParams: Params;
  path: string;
  /** Hang is allowed only on a curated collection; any refinement switches to Compare. */
  allowHang?: boolean;
  extendedFilters?: boolean;
  hidden?: Record<string, string> | undefined;
}

export async function ListingView({ pieces, searchParams, path, allowHang = false, extendedFilters = false, hidden }: ListingViewProps) {
  const [crafts, makers] = await Promise.all([getCrafts(), getMakers()]);
  const lookups: Lookups = { crafts: new Map(crafts.map((c) => [c.slug, c])), makers: new Map(makers.map((m) => [m.slug, m])) };
  const q = parseListingQuery(searchParams);
  const refined = isRefined(q);
  const result = applyListing(pieces, q, lookups);
  const mode = allowHang && !refined ? "hang" : "compare";

  const present = new Set(pieces.map((p) => p.craftSlug));
  const craftOptions = crafts.filter((c) => present.has(c.slug));
  const regions = [...new Set(craftOptions.map((c) => c.region))].sort();
  const materials = [...new Set(pieces.flatMap((p) => p.materials))].sort();
  const makerOptions = makers.filter((m) => pieces.some((p) => p.makerSlug === m.slug));
  const removeKey = (key: string) => hrefWith(path, searchParams, key === "kind" ? { kind: null, private: null } : { [key]: null, show: null });
  const clearHref = hidden?.q ? `${path}?q=${encodeURIComponent(hidden.q)}` : path;
  const nextShow = Math.min(SHOW_CAP, q.show + PAGE_SIZE);

  return (
    <div className="cat-listing" data-mode={mode}>
      <div className="cat-toolbar">
        <ResultCount shown={result.shown.length} total={result.total} modeKey={`${mode}:${JSON.stringify(searchParams)}`} />
        <Filters
          action={path}
          query={q}
          crafts={craftOptions}
          makers={makerOptions}
          regions={regions}
          materials={materials}
          extended={extendedFilters}
          hidden={hidden}
        />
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
