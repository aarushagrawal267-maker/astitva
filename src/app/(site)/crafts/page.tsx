import type { Metadata } from "next";
import { getCrafts, getPieces } from "@/content";
import { CardGrid, PageHeader, Section, TextLink } from "@/components/system";
import { CraftTile } from "@/components/atlas";

export const metadata: Metadata = {
  title: "Browse by craft",
  description: "The crafts behind the house's pieces: where each comes from, how it is made and the pieces the house offers in it.",
  alternates: { canonical: "/crafts" },
};

/**
 * /crafts (CHANGES_DEC10 §3–4): the Crafts tab is gone and craft information lives in Collections, so
 * this page is the full "Browse by craft" grid under a Collections breadcrumb, the same tiles as
 * /collections#crafts. Each tile opens the craft's own page.
 */
export default function CraftsPage() {
  const [crafts, pieces] = [getCrafts(), getPieces()];
  const craftsWithPieces = crafts.filter((c) => pieces.some((p) => p.craftSlug === c.slug));
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Collections", href: "/collections" }]}
        title="Browse by craft"
        standfirst="Open a craft to see where it comes from, how it is made and the pieces the house offers in it."
        actions={<TextLink href="/collections">The four collections</TextLink>}
      />
      <Section aria-label="Crafts">
        <CardGrid kind="pieces" max={4} aria-label="Crafts">
          {craftsWithPieces.map((c, i) => (
            <CraftTile key={c.slug} craft={c} priority={i < 4} />
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
