import type { Metadata } from "next";
import Link from "next/link";
import { getCollections, getPieces } from "@/content";
import { Container, DemoBadge, DemoRibbon } from "@/components/ui";
import "@/components/catalogue/catalogue.css";

export const metadata: Metadata = {
  title: "Collections",
  description: "Curated groupings of pieces made to order by verified Indian master artisans.",
  alternates: { canonical: "/collections" },
};

export default async function CollectionsIndex() {
  const [collections, pieces] = await Promise.all([getCollections(), getPieces()]);
  const bySlug = new Map(pieces.map((p) => [p.slug, p]));
  return (
    <>
      <DemoRibbon />
      <Container className="cat-page">
        <header className="flex flex-col gap-4">
          <p className="cat-eyebrow">Collections</p>
          <h1 className="cat-h1">Pieces gathered by an idea, made by a named hand.</h1>
          <p className="cat-lede">Each collection is hung like a room: one thought, many makers. Every piece is made after you commission it.</p>
          <p><Link href="/collections/all" className="link">See every piece in the house</Link></p>
        </header>
        <section aria-labelledby="collections-list">
          <h2 id="collections-list" className="sr-only">All collections</h2>
          <ul className="cat-index" role="list">
            {collections.map((c, i) => {
              const cover = c.pieceSlugs.map((s) => bySlug.get(s)).find(Boolean);
              return (
                <li key={c.slug} className="cat-coll-card">
                  <div className="cat-coll-cover">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cover.images.hero} alt="" loading={i < 3 ? "eager" : "lazy"} />
                    ) : null}
                    {c.isDemo ? <DemoBadge placement="overlay" className="cat-card-demo" /> : null}
                  </div>
                  <h3>
                    <Link href={`/collections/${c.slug}`} className="cat-stretch">{c.title}</Link>
                  </h3>
                  <p className="cat-detail">{c.pieceSlugs.length} {c.pieceSlugs.length === 1 ? "piece" : "pieces"}</p>
                </li>
              );
            })}
          </ul>
        </section>
      </Container>
    </>
  );
}
