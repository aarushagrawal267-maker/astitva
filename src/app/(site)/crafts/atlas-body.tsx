"use client";
/**
 * The Craft Atlas body (§3.4): reads ?craft= and ?family= in the browser (useSearchParams), so
 * /crafts prerenders statically. Render inside <Suspense> with <AtlasView active={undefined}
 * family={undefined} /> as the fallback, so the static HTML holds the full index.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getCrafts, getMakers, getPieces } from "@/content";
import { Container } from "@/components/ui";
import { AtlasFolio, RegionalIndex, buildStops } from "@/components/atlas";

export function AtlasBody() {
  const sp = useSearchParams();
  return <AtlasView active={sp.get("craft") ?? undefined} family={sp.get("family") ?? undefined} />;
}

export function AtlasView({ active, family }: { active: string | undefined; family: string | undefined }) {
  const [all, makers, pieces] = [getCrafts(), getMakers(), getPieces()];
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
