import type { Metadata } from "next";
import { getCategories, getCrafts, getPieces } from "@/content";
import { CardGrid, PageHeader, Section, TextLink } from "@/components/system";
import { ImageTile } from "@/components/catalogue";
import { CraftTile } from "@/components/atlas";
import "@/components/catalogue/catalogue.css";

export const metadata: Metadata = {
  title: "Collections",
  description: "Home Décor, Artisan Art, Luxury Gifting and Limited Edition: handmade pieces by Indian artisans, and the crafts they come from.",
  alternates: { canonical: "/collections" },
};

/**
 * Collections (CHANGES_DEC10 §4): the four categories as image tiles (the same ImageTile and the same
 * category photographs as Home's "Shop by collection", four across on wide screens, the founder's own
 * photographs in an ivory mount), then "Browse by craft"
 * (#crafts), where the craft pages are reached from now that the menu has no Crafts tab.
 */
export default function CollectionsIndex() {
  const [categories, crafts, pieces] = [getCategories(), getCrafts(), getPieces()];
  const isPhotograph = (slug: string) => pieces.find((p) => p.slug === slug)?.isDemo === false;
  const count = (slug: string) => pieces.filter((p) => p.category === slug).length;
  const craftsWithPieces = crafts.filter((c) => pieces.some((p) => p.craftSlug === c.slug));

  return (
    <>
      <PageHeader
        label="Collections"
        title="Collections"
        standfirst="Four ways into the house: pieces for the home, works of art, gifts, and pieces made only once or in very small numbers."
        actions={<TextLink href="/collections/all">See all {pieces.length} pieces</TextLink>}
      />

      <Section aria-labelledby="categories-heading" heading={{ title: "The four collections", id: "categories-heading", action: { label: "All pieces", href: "/collections/all" } }}>
        <CardGrid max={4} aria-label="Collections">
          {categories.map((c, i) => {
            const n = count(c.slug);
            return (
              <ImageTile
                key={c.slug}
                href={`/collections/${c.slug}`}
                title={c.title}
                meta={`${c.summary} ${n} ${n === 1 ? "piece" : "pieces"}.`}
                image={c.hero.src}
                alt={c.hero.alt}
                priority={i < 4}
                framed={isPhotograph(c.hero.pieceSlug)}
                as="h3"
                variant="feature"
                cue="Explore the collection"
              />
            );
          })}
        </CardGrid>
      </Section>

      <Section
        id="crafts"
        tone="sandstone"
        className="scroll-mt-24"
        aria-labelledby="crafts-heading"
        heading={{
          label: "Browse by craft",
          title: "The crafts behind the pieces",
          id: "crafts-heading",
          intro: "Open a craft to see where it comes from, how it is made and the pieces the house offers in it.",
        }}
      >
        <CardGrid kind="pieces" max={4} aria-label="Crafts">
          {craftsWithPieces.map((c, i) => (
            <CraftTile key={c.slug} craft={c} priority={i < 4} />
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
