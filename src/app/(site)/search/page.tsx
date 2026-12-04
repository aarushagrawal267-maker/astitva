import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCrafts, getJournal, getMakers, getPieces } from "@/content";
import { Container, DemoBadge, DemoRibbon } from "@/components/ui";
import { ListingView } from "@/components/catalogue";
import "@/components/catalogue/catalogue.css";

export const metadata: Metadata = {
  title: "Search",
  description: "Find pieces, crafts, makers and journal stories.",
  robots: { index: false, follow: true },
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const TABS = [
  { key: "pieces", label: "Pieces" },
  { key: "crafts", label: "Crafts" },
  { key: "artisans", label: "Artisans" },
  { key: "journal", label: "Journal" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const matches = (q: string, ...fields: (string | undefined)[]) => {
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const hay = norm(fields.filter(Boolean).join(" "));
  return terms.every((t) => hay.includes(t));
};

export default function SearchPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <DemoRibbon />
      <Container className="cat-page">
        <header className="flex flex-col gap-6">
          <h1 className="cat-h1">Search the house</h1>
          <Suspense fallback={<SearchForm q="" tab="pieces" />}>
            {searchParams.then((sp) => <SearchForm q={first(sp.q)} tab={tabOf(sp)} />)}
          </Suspense>
        </header>
        <Suspense fallback={<p className="cat-count">Searching</p>}>
          {searchParams.then((sp) => <Results sp={sp} />)}
        </Suspense>
      </Container>
    </>
  );
}

function first(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 120) ?? "";
}
function tabOf(sp: Record<string, string | string[] | undefined>): Tab {
  const t = first(sp.type);
  return TABS.some((x) => x.key === t) ? (t as Tab) : "pieces";
}

async function SearchForm({ q, tab }: { q: string; tab: Tab }) {
  const crafts = await getCrafts();
  return (
    <form action="/search" method="get" role="search" className="cat-search-form">
      <label>
        <span>What are you looking for?</span>
        <input type="search" name="q" defaultValue={q} list="search-suggestions" autoComplete="off" placeholder="A craft, a maker, a region or a piece" />
      </label>
      <datalist id="search-suggestions">
        {crafts.map((c) => <option key={c.slug} value={c.name} />)}
        {[...new Set(crafts.map((c) => c.region))].map((r) => <option key={r} value={r} />)}
      </datalist>
      {tab !== "pieces" ? <input type="hidden" name="type" value={tab} /> : null}
      <button type="submit" className="btn btn-primary">Search</button>
    </form>
  );
}

async function Results({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const q = first(sp.q);
  const tab = tabOf(sp);
  const [pieces, crafts, makers, journal] = await Promise.all([getPieces(), getCrafts(), getMakers(), getJournal()]);
  const craftOf = new Map(crafts.map((c) => [c.slug, c]));
  const makerOf = new Map(makers.map((m) => [m.slug, m]));
  if (!q) return <EmptySuggest crafts={crafts.slice(0, 6)} heading="Begin with a craft" />;

  // Consented, public fields only (§3.9).
  const hits = {
    pieces: pieces.filter((p) => matches(q, p.title, p.materials.join(" "), craftOf.get(p.craftSlug)?.name, craftOf.get(p.craftSlug)?.region, makerOf.get(p.makerSlug)?.label)),
    crafts: crafts.filter((c) => matches(q, c.name, c.region, c.state, c.family, c.summary, c.materials.join(" "))),
    artisans: makers.filter((m) => matches(q, m.label, m.district, m.state, craftOf.get(m.craftSlug)?.name)),
    journal: journal.filter((j) => matches(q, j.title, j.dek)),
  };
  const total = Object.values(hits).reduce((n, a) => n + a.length, 0);
  const href = (t: Tab) => `/search?q=${encodeURIComponent(q)}${t === "pieces" ? "" : `&type=${t}`}`;

  return (
    <section aria-labelledby="results-heading" className="flex flex-col gap-8">
      <h2 id="results-heading" className="sr-only">Results for {q}</h2>
      <nav aria-label="Result types">
        <ul role="list" className="cat-tabs list-none m-0 p-0">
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
        <EmptySuggest crafts={crafts.slice(0, 6)} heading={`Nothing in the house matches “${q}” yet.`} />
      ) : tab === "pieces" ? (
        hits.pieces.length ? (
          <ListingView pieces={hits.pieces} searchParams={sp} path="/search" extendedFilters hidden={{ q }} />
        ) : (
          <p>No pieces match. Try the other tabs, or <Link href="/bespoke" className="link">ask a master to make it to your brief</Link>.</p>
        )
      ) : (
        <ul role="list" className="cat-results">
          {tab === "crafts" && hits.crafts.map((c) => (
            <Result key={c.slug} type="Craft" href={`/crafts/${c.slug}`} title={c.name} sub={`${c.region}, ${c.state}`} image={c.image} />
          ))}
          {tab === "artisans" && hits.artisans.map((m) => (
            <Result key={m.slug} type="Artisan" href={`/artisans/${m.slug}`} title={m.label} sub={`${craftOf.get(m.craftSlug)?.name ?? ""} · ${m.district}, ${m.state}`} image={m.image} />
          ))}
          {tab === "journal" && hits.journal.map((j) => (
            <Result key={j.slug} type="Journal" href={`/journal/${j.slug}`} title={j.title} sub={j.dek} image={j.image} />
          ))}
          {hits[tab].length === 0 ? <li className="cat-result-none">Nothing under {TABS.find((t) => t.key === tab)?.label} for this search.</li> : null}
        </ul>
      )}
    </section>
  );
}

function Result({ type, href, title, sub, image }: { type: string; href: string; title: string; sub: string; image: string | null }) {
  return (
    <li className="cat-result">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" loading="lazy" />
      ) : (
        <span className="cat-result-blank" aria-hidden="true" />
      )}
      <div>
        <p className="cat-eyebrow">{type} <DemoBadge /></p>
        <h3><Link href={href} className="cat-stretch">{title}</Link></h3>
        <p className="cat-detail">{sub}</p>
      </div>
    </li>
  );
}

function EmptySuggest({ crafts, heading }: { crafts: { slug: string; name: string; region: string }[]; heading: string }) {
  return (
    <section className="cat-empty" aria-labelledby="search-empty">
      <h2 id="search-empty">{heading}</h2>
      <ul role="list">
        {crafts.map((c) => (
          <li key={c.slug}><Link href={`/crafts/${c.slug}`} className="link">{c.name}</Link> <span className="cat-opt-hint">{c.region}</span></li>
        ))}
      </ul>
      <p className="cat-empty-actions"><Link href="/bespoke" className="link">Or have a master make something to your brief</Link></p>
    </section>
  );
}
