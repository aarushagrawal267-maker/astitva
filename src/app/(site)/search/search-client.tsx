"use client";
/**
 * Search (§3.9): the form and the results read ?q= and ?type= in the browser (useSearchParams), so
 * /search prerenders statically; render both inside <Suspense>. Consented, public fields only.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { REGION_TBC, getCrafts, getJournal, getMakers, getPieces } from "@/content";
import type { Craft } from "@/content/types";
import { CardGrid, SectionHeading, TextLink } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ImageTile, ListingView } from "@/components/catalogue";
import { CraftTile } from "@/components/atlas/craft-tile";
import { MakerCard } from "@/components/artisans/maker-card";
import { withBasePath } from "@/lib/asset";

const TABS = [
  { key: "pieces", label: "Pieces" },
  { key: "crafts", label: "Crafts" },
  { key: "artisans", label: "Makers" },
  { key: "journal", label: "Journal" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const matches = (q: string, ...fields: (string | undefined)[]) => {
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const hay = norm(fields.filter(Boolean).join(" "));
  return terms.every((t) => hay.includes(t));
};

function useQuery(): { q: string; tab: Tab } {
  const sp = useSearchParams();
  const q = (sp.get("q") ?? "").trim().slice(0, 120);
  const t = sp.get("type") ?? "";
  return { q, tab: TABS.some((x) => x.key === t) ? (t as Tab) : "pieces" };
}

/** The search form for the current URL. */
export function SearchFormLive() {
  const { q, tab } = useQuery();
  return <SearchForm key={`${tab}:${q}`} q={q} tab={tab} />;
}

export function SearchForm({ q, tab }: { q: string; tab: Tab }) {
  const crafts = getCrafts();
  return (
    <form action={withBasePath("/search")} method="get" role="search" className="cat-search-form w-full">
      <label>
        <span>What are you looking for?</span>
        <input type="search" name="q" defaultValue={q} list="search-suggestions" autoComplete="off" placeholder="A craft, a maker, a region or a piece" />
      </label>
      <datalist id="search-suggestions">
        {crafts.map((c) => <option key={c.slug} value={c.name} />)}
        {[...new Set(crafts.map((c) => c.region))].filter((r) => r !== REGION_TBC).map((r) => <option key={r} value={r} />)}
      </datalist>
      {tab !== "pieces" ? <input type="hidden" name="type" value={tab} /> : null}
      <Button type="submit">Search</Button>
      {q ? null : <Suggestions />}
    </form>
  );
}

/** Results for the current URL. */
export function SearchResults() {
  const { q, tab } = useQuery();
  const [pieces, crafts, makers, journal] = [getPieces(), getCrafts(), getMakers(), getJournal()];
  const craftOf = new Map(crafts.map((c) => [c.slug, c]));
  const makerOf = new Map(makers.map((m) => [m.slug, m]));
  // A piece from one of the house's own workshops takes its place from the maker, never the demo craft's region.
  const pieceRegion = (craftSlug: string, makerSlug: string) =>
    makerOf.get(makerSlug)?.isHouseWorkshop ? undefined : craftOf.get(craftSlug)?.region;
  if (!q) return <EmptySuggest crafts={crafts.slice(0, 4)} heading="Begin with a craft" />;

  const hits = {
    pieces: pieces.filter((p) => matches(q, p.title, p.materials.join(" "), craftOf.get(p.craftSlug)?.name, pieceRegion(p.craftSlug, p.makerSlug), makerOf.get(p.makerSlug)?.label)),
    crafts: crafts.filter((c) => matches(q, c.name, c.region, c.state, c.family, c.summary, c.materials.join(" "))),
    artisans: makers.filter((m) => matches(q, m.label, m.district, m.state, craftOf.get(m.craftSlug)?.name)),
    journal: journal.filter((j) => matches(q, j.title, j.dek)),
  };
  const total = Object.values(hits).reduce((n, a) => n + a.length, 0);
  const firstWithHits: Tab = TABS.find((t) => hits[t.key].length > 0)?.key ?? "pieces";
  const href = (t: Tab) => `/search?q=${encodeURIComponent(q)}${t === "pieces" ? "" : `&type=${t}`}`;

  return (
    <div className="flex flex-col gap-8">
      <SectionHeading id="results-heading" title={`Results for “${q}”`} />
      <nav aria-label="Result types">
        <ul className="cat-tabs list-none m-0 p-0">
          {TABS.map((t) => (
            <li key={t.key}>
              <Link href={href(t.key)} aria-current={t.key === tab ? "page" : undefined}>
                {t.label} <span className="tabular-nums">({hits[t.key].length})</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {total === 0 ? (
        <EmptySuggest crafts={crafts.slice(0, 4)} heading={`Nothing in the house matches “${q}” yet`} suggest />
      ) : tab === "pieces" ? (
        hits.pieces.length ? (
          <ListingView pieces={hits.pieces} path="/search" extendedFilters hidden={{ q }} />
        ) : (
          <div className="cat-empty">
            <h3 className="type-h3">No pieces match “{q}”</h3>
            <p>The other tabs hold what the house found. A master can also make a piece to your brief.</p>
            <p className="cat-empty-actions">
              <TextLink href={href(firstWithHits)}>See {TABS.find((t) => t.key === firstWithHits)?.label.toLowerCase()}</TextLink>
              <TextLink href="/bespoke">Bespoke commissions</TextLink>
            </p>
          </div>
        )
      ) : hits[tab].length === 0 ? (
        <div className="cat-empty">
          <h3 className="type-h3">No {TABS.find((t) => t.key === tab)?.label.toLowerCase()} match “{q}”</h3>
          <p className="cat-empty-actions">
            <TextLink href={href(firstWithHits)}>See {TABS.find((t) => t.key === firstWithHits)?.label.toLowerCase()}</TextLink>
          </p>
        </div>
      ) : (
        <CardGrid aria-label={`${TABS.find((t) => t.key === tab)?.label ?? ""} results`}>
          {tab === "crafts" && hits.crafts.map((c) => <CraftTile key={c.slug} craft={c} />)}
          {tab === "artisans" && hits.artisans.map((m) => {
            const c = craftOf.get(m.craftSlug);
            return (
              <MakerCard
                key={m.slug}
                maker={{ slug: m.slug, label: m.label, craftName: c?.name ?? "", district: m.district, state: m.state, since: m.since, image: m.image, craftImage: c?.image ?? null, isDemo: m.isDemo, isHouseWorkshop: m.isHouseWorkshop ?? false }}
              />
            );
          })}
          {tab === "journal" && hits.journal.map((j) => (
            <ImageTile key={j.slug} href={`/journal/${j.slug}`} title={j.title} meta={j.dek} image={j.image} aspect="3:2" />
          ))}
        </CardGrid>
      )}
    </div>
  );
}

function EmptySuggest({ crafts, heading, suggest = false }: { crafts: Craft[]; heading: string; suggest?: boolean }) {
  return (
    <div className="flex flex-col gap-8">
      <SectionHeading id="results-heading" title={heading} action={{ label: "Commission to your brief", href: "/bespoke" }} />
      {suggest ? <Suggestions /> : null}
      <CardGrid kind="pieces" aria-label="Crafts">
        {crafts.map((c) => <CraftTile key={c.slug} craft={c} />)}
      </CardGrid>
    </div>
  );
}

const SUGGESTIONS = ["Brass", "Bastar", "Pottery", "Textile", "Bidar"];

function Suggestions() {
  return (
    <p className="cat-suggest">
      Often searched:{" "}
      {SUGGESTIONS.map((s, i) => (
        <span key={s}>
          {i > 0 ? " · " : null}
          <Link href={`/search?q=${encodeURIComponent(s)}`}>{s}</Link>
        </span>
      ))}
    </p>
  );
}
