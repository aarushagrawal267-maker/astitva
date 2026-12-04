import type { Metadata } from "next";
import { Suspense } from "react";
import { getCollections, getCrafts, getPieces } from "@/content";
import type { Piece } from "@/content/types";
import { CardGrid, PageHeader, Section } from "@/components/system";
import { ImageTile, ListingBody, ListingView } from "@/components/catalogue";
import "@/components/catalogue/catalogue.css";

export const metadata: Metadata = {
  title: "Collection",
  description: "Every piece the house can commission, made to order by verified Indian master artisans, and the collections they are gathered in.",
  alternates: { canonical: "/collections" },
};

/** Collection (RESTRUCTURE_PLAN §4): browse and buy. PageHeader, the filter bar and grid, then the collections. */
export default async function CollectionsIndex() {
  const [collections, pieces, crafts] = [getCollections(), getPieces(), getCrafts()];
  const bySlug = new Map(pieces.map((p) => [p.slug, p]));
  const craftImage = new Map(crafts.map((c) => [c.slug, c.image]));
  // Each collection is shown by a different piece, so no two covers repeat.
  const used = new Set<string>();
  const tiles = collections.map((c) => {
    const members = c.pieceSlugs.map((s) => bySlug.get(s)).filter((p): p is Piece => Boolean(p));
    const cover = members.find((p) => !used.has(p.slug)) ?? members[0];
    if (cover) used.add(cover.slug);
    return { c, cover, count: members.length };
  });
  return (
    <>
      <PageHeader
        label="Collection"
        title="Pieces gathered by an idea, made by a named hand."
        standfirst="Each collection is hung like a room: one thought, many makers. Every piece is made after you commission it."
      />

      <Section className="cat-section" aria-label="All pieces">
        <Suspense fallback={<ListingBody pieces={pieces} searchParams={{}} path="/collections" extendedFilters />}>
          <ListingView pieces={pieces} path="/collections" extendedFilters />
        </Suspense>
      </Section>

      <Section
        tone="sandstone"
        aria-labelledby="collections-list"
        heading={{ title: "The collections", id: "collections-list", intro: "Rooms of the house: each gathered around one idea." }}
      >
        <CardGrid kind="pieces" aria-label="Collections">
          {tiles.map(({ c, cover, count }, i) => (
            <ImageTile
              key={c.slug}
              className="cat-coll-card"
              href={`/collections/${c.slug}`}
              title={c.title}
              meta={`${count} ${count === 1 ? "piece" : "pieces"}`}
              image={cover?.images.hero}
              fallbackSrc={cover ? craftImage.get(cover.craftSlug) : crafts[0]?.image}
              alt={cover ? `${cover.title}, from ${c.title}` : ""}
              priority={i < 2}
            />
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
