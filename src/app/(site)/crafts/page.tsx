import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { getCrafts, getMakers, getPieces } from "@/content";
import { Container, DemoRibbon } from "@/components/ui";
import { AtlasFolio, RegionalIndex, buildStops } from "@/components/atlas";

export const metadata: Metadata = {
  title: "The Craft Atlas",
  description: "India's crafts, place by place: the regions, the makers and the pieces of the house.",
  alternates: { canonical: "/crafts" },
};

type Search = Promise<{ craft?: string; family?: string }>;

export default function CraftsPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <DemoRibbon />
      <Container className="py-12 sm:py-20">
        <h1 className="font-serif text-4xl sm:text-6xl">The Craft Atlas</h1>
        <p className="mt-4 max-w-[60ch]">Each craft here is chosen with the people who practise it, in the place it belongs to. Only regions we have confirmed with a maker are marked.</p>
      </Container>
      <Suspense fallback={<Container><p>Opening the index…</p></Container>}>
        <AtlasBody searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AtlasBody({ searchParams }: { searchParams: Search }) {
  const { craft: active, family } = await searchParams;
  const [all, makers, pieces] = await Promise.all([getCrafts(), getMakers(), getPieces()]);
  const families = [...new Set(all.map((c) => c.family))];
  const crafts = family ? all.filter((c) => c.family === family) : all;
  const stops = buildStops(crafts);
  const ordered = stops.flatMap((s) => s.crafts);
  const makerCounts = Object.fromEntries(all.map((c) => [c.slug, makers.filter((m) => m.craftSlug === c.slug).length]));
  const i = ordered.findIndex((c) => c.slug === active);
  const current = i >= 0 ? ordered[i] : undefined;
  const first = stops[0];

  return (
    <Container className="pb-20">
      {!current && first && <p className="mb-6 text-[var(--teak)]">Begin at 01 · {first.state}</p>}
      {all.length >= 6 && (
        <div role="group" aria-label="Filter by family" className="mb-8 flex flex-wrap gap-2">
          <Link className="atlas-toggle" href="/crafts" aria-pressed={!family}>All</Link>
          {families.map((f) => (
            <Link key={f} className="atlas-toggle" href={`/crafts?family=${encodeURIComponent(f)}`} aria-pressed={family === f}>{f}</Link>
          ))}
        </div>
      )}
      <div className="grid gap-10 xl:grid-cols-12">
        <div className={current ? "xl:col-span-7" : "xl:col-span-12"}>
          <RegionalIndex stops={stops} active={current?.slug} family={family} makerCounts={makerCounts} />
        </div>
        {current && (
          <div className="xl:col-span-5">
            <AtlasFolio craft={current} family={family}
              pieces={pieces.filter((p) => p.craftSlug === current.slug)}
              makers={makers.filter((m) => m.craftSlug === current.slug)}
              prev={ordered[i - 1]} next={ordered[i + 1]} />
          </div>
        )}
      </div>
      <section aria-labelledby="road" className="mt-20">
        <h2 id="road" className="font-serif text-3xl">The road ahead</h2>
        <p className="mt-2 max-w-[60ch]">More regions join only when a maker there has agreed to work with the house. <Link className="link" href="/viewing-room">See the pieces by lamp-light</Link>.</p>
      </section>
    </Container>
  );
}
