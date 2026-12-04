/**
 * The Craft Atlas index (§3.5, §5B.9). TYPOGRAPHIC REGIONAL INDEX: the spec requires official Survey of
 * India boundary data for any outline of India; that data is not available offline, so no map is drawn
 * (never an inaccurate map). The index is the primary, complete path; rows are server-rendered links.
 */
import Link from "next/link";
import type { Craft } from "@/content/types";
import { DemoBadge } from "@/components/ui";
import { DemoImage } from "@/components/ui/demo-image";
import "./atlas.css";

export type AtlasStop = { n: number; state: string; crafts: Craft[] };

/** Frozen stop order: authored once, by state, in the order the crafts first appear in the content layer. */
export function buildStops(crafts: Craft[]): AtlasStop[] {
  const stops: AtlasStop[] = [];
  for (const c of crafts) {
    const s = stops.find((x) => x.state === c.state);
    if (s) s.crafts.push(c);
    else stops.push({ n: stops.length + 1, state: c.state, crafts: [c] });
  }
  return stops;
}

export function RegionalIndex({ stops, active, family, makerCounts }: { stops: AtlasStop[]; active?: string | undefined; family?: string | undefined; makerCounts: Record<string, number> }) {
  return (
    <nav aria-label="Craft Atlas index" className="atlas-plate p-4 sm:p-8">
      <p className="mb-6 text-sm text-[var(--teak)]">A regional index, read from north to south as the house has assembled it.</p>
      <ol className="list-none p-0 m-0 grid gap-x-12 gap-y-8 md:grid-cols-2">
        {stops.map((stop) => (
          <li key={stop.state}>
            <h3 className="font-serif text-xl mb-2 flex items-center gap-3">
              <span className="atlas-seal" aria-hidden="true">{String(stop.n).padStart(2, "0")}</span>
              {stop.state}
            </h3>
            <ul className="list-none p-0 m-0">
              {stop.crafts.map((c) => {
                const qs = new URLSearchParams({ craft: c.slug, ...(family ? { family } : {}) });
                const count = makerCounts[c.slug] ?? 0;
                return (
                  <li key={c.slug}>
                    <Link href={`/crafts?${qs}#folio`} scroll={false} className="atlas-row" aria-current={active === c.slug ? "true" : undefined}>
                      <DemoImage src={c.image.replace("/hero.webp", "/hero-800.webp")} alt="" aria-hidden="true" loading="lazy" width={56} height={70} className="h-[70px] w-14 bg-[var(--paper)] object-cover" />
                      <span>
                        <span className="font-serif text-lg">{c.name}</span> <DemoBadge />
                        <span className="block text-sm text-[var(--color-text-muted)]">{c.region}</span>
                      </span>
                      <span className="text-sm">{count > 0 ? `${count} ${count === 1 ? "maker" : "makers"}` : "Coming to the house"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </nav>
  );
}
