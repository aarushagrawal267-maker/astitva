import type { Metadata } from "next";
import { Suspense } from "react";
import { getCollections, getCrafts, getPieces } from "@/content";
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
  return (
    <>
      <PageHeader
        label="Collection"
        title="Pieces gathered by an idea, made by a named hand."
        standfirst="Each collection is hung like a room: one thought, many makers. Every piece is made after you commission it."
      />

      <Section aria-labelledby="all-pieces" heading={{ title: "All pieces", id: "all-pieces" }}>
        <Suspense fallback={<ListingBody pieces={pieces} searchParams={{}} path="/collections" extendedFilters />}>
          <ListingView pieces={pieces} path="/collections" extendedFilters />
        </Suspense>
      </Section>

      <Section tone="sandstone" aria-labelledby="collections-list" heading={{ title: "The collections", id: "collections-list" }}>
        <CardGrid>
          {collections.map((c, i) => {
            const cover = c.pieceSlugs.map((s) => bySlug.get(s)).find(Boolean);
            return (
              <ImageTile
                key={c.slug}
                className="cat-coll-card"
                href={`/collections/${c.slug}`}
                title={c.title}
                meta={`${c.pieceSlugs.length} ${c.pieceSlugs.length === 1 ? "piece" : "pieces"}`}
                image={cover?.images.hero}
                fallbackSrc={cover ? craftImage.get(cover.craftSlug) : crafts[0]?.image}
                priority={i < 2}
              />
            );
          })}
        </CardGrid>
      </Section>
    </>
  );
}
