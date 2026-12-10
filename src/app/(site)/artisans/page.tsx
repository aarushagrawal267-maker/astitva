import type { Metadata } from "next";
import { ArtisanIndex } from "@/components/artisans/artisan-index";
import { PageHeader, Section } from "@/components/system";
import { getCrafts, getMakers } from "@/content";

export const metadata: Metadata = {
  title: "The makers",
  description: "Meet the verified master artisans working with the house, by craft and region.",
};

/** /artisans (§3.7, RESTRUCTURE_PLAN §4): how makers are chosen and verified, filters, the grid of MakerCards. */
export default async function ArtisansPage() {
  const [makers, crafts] = [getMakers(), getCrafts()];
  const craftOf = new Map(crafts.map((c) => [c.slug, c]));
  const cards = makers.map((m) => ({
    slug: m.slug, label: m.label, craftSlug: m.craftSlug, craftName: craftOf.get(m.craftSlug)?.name ?? "",
    district: m.district, state: m.state, since: m.since, image: m.image, craftImage: craftOf.get(m.craftSlug)?.image ?? null, isDemo: m.isDemo, isHouseWorkshop: m.isHouseWorkshop ?? false,
  }));
  const craftOptions = crafts.filter((c) => makers.some((m) => m.craftSlug === c.slug)).map((c) => ({ value: c.slug, label: c.name }));
  const regions = [...new Set(makers.map((m) => m.state).filter(Boolean))].sort().map((s) => ({ value: s, label: s }));

  return (
    <>
      <PageHeader
        label="Makers"
        title="Every piece carries a name."
        standfirst="We work only with makers we have met at their bench. Each is verified in person — identity, workshop, skill — and paid directly, under a written agreement."
      />
      <Section
        aria-labelledby="makers-heading"
        heading={{
          title: "All makers",
          id: "makers-heading",
          intro: "Portraits are published at each maker’s choice. Until then, we show their work.",
          action: { label: "How we verify", href: "/authenticity" },
        }}
      >
        {cards.length ? (
          <ArtisanIndex makers={cards} crafts={craftOptions} regions={regions} />
        ) : (
          <p className="type-body-l">Our first masters are being introduced.</p>
        )}
      </Section>
    </>
  );
}
