import type { Metadata } from "next";
import { getCrafts } from "@/content";
import { CardGrid, PageHeader, Section, TextLink } from "@/components/system";
import { CraftTile } from "@/components/atlas";

export const metadata: Metadata = {
  title: "The Craft Atlas",
  description: "India's crafts, place by place: the regions, the makers and the pieces of the house.",
  alternates: { canonical: "/crafts" },
};

/** Crafts index (RESTRUCTURE_PLAN §4): PageHeader, then a grid of craft tiles (image, name, region). */
export default function CraftsPage() {
  const crafts = getCrafts();
  return (
    <>
      <PageHeader
        label="Crafts"
        title="The Craft Atlas"
        standfirst="Each craft here is chosen with the people who practise it, in the place it belongs to. Only regions we have confirmed with a maker are marked."
      />

      <Section aria-labelledby="all-crafts" heading={{ title: "All crafts", id: "all-crafts" }}>
        <CardGrid aria-label="Crafts">
          {crafts.map((c, i) => (
            <CraftTile key={c.slug} craft={c} priority={i < 4} />
          ))}
        </CardGrid>
      </Section>

      <Section
        tone="sandstone"
        aria-labelledby="road"
        heading={{ title: "The road ahead", id: "road", intro: "More regions join only when a maker there has agreed to work with the house." }}
      >
        <TextLink href="/viewing-room">See the pieces by lamp-light</TextLink>
      </Section>
    </>
  );
}
