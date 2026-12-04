import type { Metadata } from "next";
import { ArtisanIndex } from "@/components/artisans/artisan-index";
import { Container } from "@/components/ui/container";
import { DemoRibbon } from "@/components/ui/demo-badge";
import { Link } from "@/components/ui/link";
import { getCrafts, getMakers } from "@/content";

export const metadata: Metadata = {
  title: "The makers",
  description: "Meet the verified master artisans working with the house, by craft and region.",
};

/** /artisans (§3.7): how makers are chosen and verified, filters, the grid. */
export default async function ArtisansPage() {
  const [makers, crafts] = await Promise.all([getMakers(), getCrafts()]);
  const craftName = new Map(crafts.map((c) => [c.slug, c.name]));
  const cards = makers.map((m) => ({
    slug: m.slug, label: m.label, craftSlug: m.craftSlug, craftName: craftName.get(m.craftSlug) ?? "",
    district: m.district, state: m.state, since: m.since, image: m.image, isDemo: m.isDemo,
  }));
  const craftOptions = crafts.filter((c) => makers.some((m) => m.craftSlug === c.slug)).map((c) => ({ value: c.slug, label: c.name }));
  const regions = [...new Set(makers.map((m) => m.state))].sort().map((s) => ({ value: s, label: s }));
  const anyDemo = makers.some((m) => m.isDemo);

  return (
    <>
      {anyDemo ? <DemoRibbon /> : null}
      <Container as="header" className="pt-16 pb-12 lg:pt-24">
        <p className="type-label text-text-muted">The makers</p>
        <h1 className="mt-4 max-w-[18ch] type-display text-ink">Every piece carries a name.</h1>
        <div className="mt-8 grid max-w-[66ch] gap-4 type-body-l">
          <p>
            We work only with makers we have met at their bench. Each is verified in person — identity, workshop, skill — and
            paid directly, under a written agreement.
          </p>
          <p className="type-body text-text-muted">
            Portraits are published at each maker&rsquo;s choice. <Link href="/authenticity">How we verify</Link>
          </p>
        </div>
      </Container>
      <Container as="section" aria-labelledby="makers-heading" className="pb-24">
        <h2 id="makers-heading" className="sr-only">All makers</h2>
        {cards.length ? (
          <ArtisanIndex makers={cards} crafts={craftOptions} regions={regions} />
        ) : (
          <p className="type-body-l">Our first masters are being introduced.</p>
        )}
      </Container>
    </>
  );
}
