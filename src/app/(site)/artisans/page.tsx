import type { Metadata } from "next";
import { ArtisanIndex } from "@/components/artisans/artisan-index";
import Link from "next/link";
import { Button, PageHeader, Section } from "@/components/system";
import { getCrafts, getMakers } from "@/content";
import { REPLY_WINDOW } from "@/messages/en/shell";

export const metadata: Metadata = {
  title: "The makers",
  description: "The workshops behind every ASTITVA piece: the house's own workshops and the crafts they practise, by craft and region.",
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
        title="The workshops behind every piece."
        standfirst="Every piece names the workshop that made it, and its maker once they have agreed to be named. We work with makers we have met at their bench, under a written agreement, and pay them directly."
      />
      <Section
        aria-labelledby="makers-heading"
        heading={{
          title: "By craft and region",
          id: "makers-heading",
          intro: "Portraits are published at each maker’s choice. Until then, we show their work.",
          action: { label: "How we verify", href: "/authenticity" },
        }}
      >
        {cards.length ? (
          <ArtisanIndex makers={cards} crafts={craftOptions} regions={regions} />
        ) : (
          <p className="type-body-l">Our first makers are being introduced.</p>
        )}
      </Section>
      <Section tone="sandstone" aria-labelledby="makers-join">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:gap-12">
          <div className="max-w-[48ch]">
            <h2 id="makers-join" className="type-h3 m-0 text-heading">
              Are you an artisan?
            </h2>
            <p className="mt-3 mb-0 type-body text-text-muted">
              Alone or as a group, tell us about your craft. We reply within {REPLY_WINDOW.collaborations}.
            </p>
          </div>
          <Button asChild>
            <Link href="/collaborations?as=artisan" prefetch={false}>
              Register to collaborate
            </Link>
          </Button>
        </div>
      </Section>
    </>
  );
}
