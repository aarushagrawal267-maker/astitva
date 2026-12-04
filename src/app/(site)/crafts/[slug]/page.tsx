import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCraft, getCrafts, getJournal, getMakers, getPieces } from "@/content";
import { Container, DemoBadge, DemoRibbon } from "@/components/ui";
import { PieceCard } from "@/components/catalogue/piece-card";
import { NotifyForm } from "@/components/atlas";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  return (await getCrafts()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const craft = await getCraft((await params).slug);
  if (!craft) return { title: "Craft not found" };
  return { title: craft.name, description: craft.summary, alternates: { canonical: `/crafts/${craft.slug}` } };
}

export default async function CraftPage({ params }: { params: Params }) {
  const { slug } = await params;
  const craft = await getCraft(slug);
  if (!craft) notFound();
  const [allCrafts, makers, pieces, journal] = await Promise.all([getCrafts(), getMakers(), getPieces(), getJournal()]);
  const masters = makers.filter((m) => m.craftSlug === slug);
  const craftPieces = pieces.filter((p) => p.craftSlug === slug);
  const related = allCrafts.filter((c) => c.slug !== slug && c.family === craft.family).slice(0, 3);
  const posts = journal.filter((p) => p.body.join(" ").includes(craft.name) || p.title.includes(craft.name)).slice(0, 2);
  const withModel = craftPieces.find((p) => p.model);
  const coming = masters.length === 0;
  const weeks = craftPieces.map((p) => p.leadWeeks);
  const time = weeks.length ? `${Math.min(...weeks.map((w) => w[0]))}–${Math.max(...weeks.map((w) => w[1]))} weeks` : undefined;

  return (
    <article>
      <DemoRibbon />
      <figure className="relative m-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={craft.image} alt={`${craft.name}: the craft's own mark, in close detail`} className="w-full aspect-[4/5] sm:aspect-[21/9] object-cover" />
        <DemoBadge placement="overlay" />
        <figcaption className="sr-only">Photograph for demonstration.</figcaption>
      </figure>
      <Container className="py-10 sm:py-16">
        <p className="text-sm text-[var(--teak)]"><Link className="link-standalone" href={`/crafts?craft=${craft.slug}`}>Craft Atlas</Link> · {craft.region}, {craft.state}</p>
        <h1 className="font-serif text-4xl sm:text-6xl mt-2">{craft.name} <DemoBadge /></h1>
        <p className="mt-4 max-w-[60ch] text-lg">{craft.summary}</p>
      </Container>

      {coming ? (
        <Container className="pb-20">
          <h2 className="font-serif text-3xl">Coming to the house</h2>
          <p className="mt-2 mb-6 max-w-[60ch]">We publish a craft only once a maker has agreed to work with us.</p>
          <NotifyForm craftName={craft.name} />
        </Container>
      ) : (
        <>
          <Container as="section" aria-labelledby="ledger" className="pb-16">
            <h2 id="ledger" className="font-serif text-2xl">Ledger</h2>
            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8">
              {([["Materials", craft.materials.join(", ")], ["Region", `${craft.region}, ${craft.state}`], ["Time for one piece", time], ["Masters", String(masters.length)], ["Pieces", String(craftPieces.length)], ["GI status", craft.giStatus]] as const)
                .filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="border-t border-[var(--stone-line)] py-3"><dt className="text-sm text-[var(--color-text-muted)]">{k}</dt><dd className="m-0">{v}</dd></div>
                ))}
            </dl>
          </Container>
          <Container as="section" aria-labelledby="stages" className="pb-16">
            <h2 id="stages" className="font-serif text-2xl">The stages</h2>
            <p className="text-sm mt-1">Stages described in words; photographs follow once recorded at the workshop.</p>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {craft.process.map((s, n) => (
                <li key={n} className="border-t border-[var(--stone-line)] pt-3"><span className="font-mono text-sm">{String(n + 1).padStart(2, "0")}</span> {s}</li>
              ))}
              {withModel && (
                <li className="border-t border-[var(--stone-line)] pt-3">The finished piece · <Link className="link" href={`/piece/${withModel.slug}?view=3d`}>Turn it in 3D</Link> <span className="text-sm">(a 3D render of the piece)</span></li>
              )}
            </ol>
          </Container>
          <Container as="section" aria-labelledby="place" className="pb-16">
            <h2 id="place" className="font-serif text-2xl">Why here</h2>
            <p className="mt-2 max-w-[60ch]">{craft.name} belongs to {craft.region}, in {craft.state}. <Link className="link" href={`/crafts?craft=${craft.slug}#folio`}>Open in the Craft Atlas</Link></p>
          </Container>
          <Container as="section" aria-labelledby="masters" className="pb-16">
            <h2 id="masters" className="font-serif text-2xl">Masters</h2>
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 list-none p-0">
              {masters.map((m) => (
                <li key={m.slug} className="border-t border-[var(--stone-line)] pt-3">
                  <Link className="link-standalone font-serif text-lg" href={`/artisans/${m.slug}`}>{m.label}</Link> <DemoBadge />
                  <p className="text-sm">{m.district}, {m.state} · at the bench since {m.since}</p>
                </li>
              ))}
            </ul>
          </Container>
          <Container as="section" id="pieces" aria-labelledby="pieces-h" className="pb-16 scroll-mt-24">
            <h2 id="pieces-h" className="font-serif text-2xl">Pieces</h2>
            {craftPieces.length ? (
              <ul className="mt-6 grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 list-none p-0">
                {craftPieces.map((p) => <li key={p.slug}><PieceCard piece={p} craft={craft} /></li>)}
              </ul>
            ) : <p className="mt-2">No pieces are available just now.</p>}
            <p className="mt-6"><Link className="link" href={`/care/${craft.slug}`}>Caring for {craft.name}</Link></p>
          </Container>
          {posts.length > 0 && (
            <Container as="section" aria-labelledby="journal" className="pb-16">
              <h2 id="journal" className="font-serif text-2xl">From the journal</h2>
              <ul className="mt-4 list-none p-0">{posts.map((p) => <li key={p.slug}><Link className="link-standalone" href={`/journal/${p.slug}`}>{p.title}</Link> <DemoBadge /></li>)}</ul>
            </Container>
          )}
        </>
      )}
      {related.length > 0 && (
        <Container as="section" aria-labelledby="related" className="pb-20">
          <h2 id="related" className="font-serif text-2xl">Related by hand</h2>
          <ul className="mt-4 flex flex-wrap gap-6 list-none p-0">{related.map((c) => <li key={c.slug}><Link className="link-standalone" href={`/crafts/${c.slug}`}>{c.name}</Link></li>)}</ul>
        </Container>
      )}
    </article>
  );
}
