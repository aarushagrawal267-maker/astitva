import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCollection, getCollections, getCrafts, getJournal, getMakers, getPieces, viewingRoomHang } from "@/content";
import type { Collection, Piece } from "@/content/types";
import { Button, Container, DemoBadge, DemoRibbon } from "@/components/ui";
import { ListingView } from "@/components/catalogue";
import "@/components/catalogue/catalogue.css";

type Params = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

const ALL: Collection = { pieceSlugs: [], slug: "all", title: "Every piece", summary: "Every piece the house can commission today, from every master and every region.", isDemo: true };

export async function generateStaticParams() {
  return [{ slug: "all" }, ...(await getCollections()).map((c) => ({ slug: c.slug }))];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const c = slug === "all" ? ALL : await getCollection(slug);
  if (!c) return { title: "Collection not found" };
  return { title: c.title, description: c.summary, alternates: { canonical: `/collections/${c.slug}` } };
}

export default async function CollectionPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { slug } = await params;
  const isAll = slug === "all";
  const collection: Collection | null = isAll ? ALL : await getCollection(slug);
  if (!collection) notFound();
  const [all, crafts, makers, journal] = await Promise.all([getPieces(), getCrafts(), getMakers(), getJournal()]);
  const bySlug = new Map(all.map((p) => [p.slug, p]));
  const pieces: Piece[] = isAll ? all : collection.pieceSlugs.map((s) => bySlug.get(s)).filter((p): p is Piece => Boolean(p));
  const hero = pieces[0];
  const craftMap = new Map(crafts.map((c) => [c.slug, c]));
  const makerCount = new Set(pieces.map((p) => p.makerSlug)).size;
  const regionCount = new Set(pieces.map((p) => craftMap.get(p.craftSlug)?.region).filter(Boolean)).size;
  const inRoom = new Set(viewingRoomHang().map((h) => h.pieceSlug));
  const standing = pieces.filter((p) => inRoom.has(p.slug)).length;
  const firstCraft = pieces[0]?.craftSlug;
  const related = journal
    .filter((j) => pieces.some((p) => j.body.join(" ").includes(craftMap.get(p.craftSlug)?.name ?? "\u0000")))
    .slice(0, 2);
  void makers;

  return (
    <>
      <DemoRibbon />
      <Container className="cat-page">
        <header className="cat-hero">
          <div className="flex flex-col gap-4">
            <p className="cat-eyebrow">
              <Link href="/collections" className="link">Collections</Link>
            </p>
            <h1 className="cat-h1">{collection.title} {collection.isDemo ? <DemoBadge /> : null}</h1>
            <p className="cat-lede hidden sm:block">{collection.summary}</p>
            <details className="cat-essay sm:hidden">
              <summary>Read the essay</summary>
              <p className="cat-lede">{collection.summary}</p>
            </details>
          </div>
          {hero && !isAll ? (
            <div className="cat-hero-image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={hero.images.hero} alt={`${hero.title}, from ${collection.title}`} />
            </div>
          ) : null}
        </header>

        {standing >= 4 ? (
          <p>
            {standing} of these pieces stand in the Viewing Room ·{" "}
            <Link href={`/viewing-room?collection=${collection.slug}`} className="link">Enter with this collection</Link>
          </p>
        ) : null}

        <section aria-labelledby="pieces-heading">
          <h2 id="pieces-heading" className="sr-only">Pieces in {collection.title}</h2>
          {pieces.length === 0 ? (
            <div className="cat-empty">
              <p className="cat-lede">This collection is being made.</p>
              <Link href="/bespoke" className="link">Commission something of your own</Link>
            </div>
          ) : (
            <Suspense fallback={<p className="cat-count">{pieces.length} pieces</p>}>
              {searchParams.then((sp) => (
                <ListingView pieces={pieces} searchParams={sp} path={`/collections/${collection.slug}`} allowHang={!isAll} extendedFilters={isAll} />
              ))}
            </Suspense>
          )}
        </section>

        {pieces.length > 0 ? (
          <section className="cat-closing" aria-label="End of the collection">
            <p>
              That is every piece in {collection.title}: made by {makerCount} {makerCount === 1 ? "master" : "masters"} in {regionCount}{" "}
              {regionCount === 1 ? "region" : "regions"}.
            </p>
            <Button asChild variant="secondary">
              <Link href={`/bespoke${firstCraft ? `?craft=${firstCraft}` : ""}`}>Commission something of your own</Link>
            </Button>
          </section>
        ) : null}

        {related.length > 0 ? (
          <section aria-labelledby="related-journal" className="flex flex-col gap-6">
            <h2 id="related-journal" className="cat-eyebrow">From the journal</h2>
            <ul role="list" className="cat-related list-none p-0 m-0">
              {related.map((j) => (
                <li key={j.slug} className="cat-coll-card">
                  <h3><Link href={`/journal/${j.slug}`} className="cat-stretch">{j.title}</Link> {j.isDemo ? <DemoBadge /> : null}</h3>
                  <p className="cat-detail">{j.dek}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </Container>
    </>
  );
}
