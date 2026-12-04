import type { Metadata } from "next";
import { getCrafts } from "@/content";
import { CardGrid, PageHeader, Section, TextCard } from "@/components/system";
import { CraftTile } from "@/components/atlas";

export const metadata: Metadata = {
  title: "The Craft Atlas",
  description: "India's crafts, place by place: how each is made, who makes it and the pieces of the house.",
  alternates: { canonical: "/crafts" },
};

const PRINCIPLES = [
  {
    title: "Chosen with the makers",
    body: "A craft joins the atlas only when a maker in the place it belongs to has agreed to work with the house.",
    link: { label: "The Maker Charter", href: "/house/charter" },
  },
  {
    title: "Made where it belongs",
    body: "Every piece is made to order in the maker's own workshop, by the method described on its craft's page.",
    link: { label: "How we work", href: "/house/model" },
  },
  {
    title: "Recorded for life",
    body: "Each piece is signed and numbered, and carries a certificate that names its maker and its place.",
    link: { label: "Authenticity", href: "/authenticity" },
  },
] as const;

/** Crafts index (RESTRUCTURE_PLAN §4): PageHeader, then a grid of craft tiles (image, name, region). */
export default function CraftsPage() {
  const crafts = getCrafts();
  return (
    <>
      <PageHeader
        label="Crafts"
        title="The Craft Atlas"
        standfirst="Each craft is practised where it belongs, by makers who have agreed to work with the house. Open one to see how it is made, who makes it and the pieces it brings to the collection."
      />

      <Section aria-labelledby="all-crafts" heading={{ title: "All crafts", id: "all-crafts", label: `${crafts.length} crafts, ${new Set(crafts.map((c) => c.state)).size} states` }}>
        <CardGrid kind="pieces" max={3} aria-label="Crafts">
          {crafts.map((c, i) => (
            <CraftTile key={c.slug} craft={c} priority={i < 3} />
          ))}
        </CardGrid>
      </Section>

      <Section
        tone="sandstone"
        aria-labelledby="principles"
        heading={{ label: "The house and its crafts", title: "How a craft comes to the house", id: "principles", action: { label: "Meet the makers", href: "/artisans" } }}
      >
        <CardGrid max={3}>
          {PRINCIPLES.map((p, i) => (
            <TextCard key={p.title} label={String(i + 1).padStart(2, "0")} title={p.title} link={p.link}>
              <p>{p.body}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
