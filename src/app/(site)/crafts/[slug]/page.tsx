import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCraft, getCrafts, getJournal, getMakers, getPieces } from "@/content";
import { CardGrid, PageHeader, PieceCard, Section, TextLink } from "@/components/system";
import { ImageTile } from "@/components/catalogue/image-tile";
import { CraftTile, NotifyForm } from "@/components/atlas";
import { MakerCard } from "@/components/artisans/maker-card";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  return getCrafts().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const craft = getCraft((await params).slug);
  if (!craft) return { title: "Craft not found" };
  return { title: craft.name, description: craft.summary, alternates: { canonical: `/crafts/${craft.slug}` } };
}

/** Craft detail (RESTRUCTURE_PLAN §4): PageHeader with image, then the ledger, process steps, makers and pieces. */
export default async function CraftPage({ params }: { params: Params }) {
  const { slug } = await params;
  const craft = getCraft(slug);
  if (!craft) notFound();
  const [allCrafts, makers, pieces, journal] = [getCrafts(), getMakers(), getPieces(), getJournal()];
  const masters = makers.filter((m) => m.craftSlug === slug);
  const craftPieces = pieces.filter((p) => p.craftSlug === slug);
  const related = allCrafts.filter((c) => c.slug !== slug && c.family === craft.family).slice(0, 4);
  const posts = journal.filter((p) => p.body.join(" ").includes(craft.name) || p.title.includes(craft.name)).slice(0, 3);
  const withModel = craftPieces.find((p) => p.model);
  const coming = masters.length === 0;
  const weeks = craftPieces.map((p) => p.leadWeeks);
  const time = weeks.length ? `${Math.min(...weeks.map((w) => w[0]))}–${Math.max(...weeks.map((w) => w[1]))} weeks` : undefined;

  return (
    <article>
      <PageHeader
        breadcrumb={[{ label: "Crafts", href: "/crafts" }]}
        label={`${craft.region}, ${craft.state}`}
        title={craft.name}
        standfirst={craft.summary}
        plate={{ src: craft.image, alt: `${craft.name}, ${craft.region}`, caption: `${craft.name}, ${craft.region}`, demo: craft.isDemo }}
      />

      {coming ? (
        <Section
          aria-labelledby="coming"
          heading={{ title: "Coming to the house", id: "coming", intro: "We publish a craft only once a maker has agreed to work with us." }}
        >
          <NotifyForm craftName={craft.name} />
        </Section>
      ) : (
        <>
          <Section aria-labelledby="ledger" heading={{ title: "Ledger", id: "ledger" }}>
            <dl className="m-0 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {([["Materials", craft.materials.join(", ")], ["Region", `${craft.region}, ${craft.state}`], ["Time for one piece", time], ["Masters", String(masters.length)], ["Pieces", String(craftPieces.length)], ["GI status", craft.giStatus]] as const)
                .filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="border-t border-line py-3"><dt className="type-small text-text-muted">{k}</dt><dd className="m-0">{v}</dd></div>
                ))}
            </dl>
          </Section>

          <Section
            aria-labelledby="stages"
            heading={{ title: "The stages", id: "stages", intro: "Stages described in words; photographs follow once recorded at the workshop." }}
          >
            <ol className="m-0 grid list-none gap-6 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {craft.process.map((s, n) => (
                <li key={n} className="border-t border-line-strong pt-4">
                  <span className="type-label text-text-muted">{String(n + 1).padStart(2, "0")}</span>
                  <p className="mt-2 mb-0 type-body">{s}</p>
                </li>
              ))}
              {withModel && (
                <li className="border-t border-line-strong pt-4">
                  <span className="type-label text-text-muted">{String(craft.process.length + 1).padStart(2, "0")}</span>
                  <p className="mt-2 mb-0 type-body">The finished piece, as a 3D render.</p>
                  <TextLink href={`/piece/${withModel.slug}?view=3d`} className="mt-2">Turn it in 3D</TextLink>
                </li>
              )}
            </ol>
          </Section>

          <Section aria-labelledby="place" heading={{ title: "Why here", id: "place", intro: `${craft.name} belongs to ${craft.region}, in ${craft.state}.` }}>
            <TextLink href="/crafts">All crafts</TextLink>
          </Section>

          <Section aria-labelledby="masters" heading={{ title: "Masters", id: "masters", action: { label: "All makers", href: "/artisans" } }}>
            <CardGrid>
              {masters.map((m) => (
                <MakerCard
                  key={m.slug}
                  maker={{ slug: m.slug, label: m.label, craftName: craft.name, district: m.district, state: m.state, since: m.since, image: m.image, craftImage: craft.image, isDemo: m.isDemo }}
                />
              ))}
            </CardGrid>
          </Section>

          <Section
            id="pieces"
            aria-labelledby="pieces-h"
            className="scroll-mt-24"
            heading={{ title: "Pieces", id: "pieces-h", action: { label: `Caring for ${craft.name}`, href: `/care/${craft.slug}` } }}
          >
            {craftPieces.length ? (
              <CardGrid kind="pieces">
                {craftPieces.map((p) => <PieceCard key={p.slug} piece={p} craft={craft} />)}
              </CardGrid>
            ) : <p className="m-0 type-body">No pieces are available just now.</p>}
          </Section>

          {posts.length > 0 && (
            <Section aria-labelledby="journal" heading={{ title: "From the journal", id: "journal", action: { label: "All journal entries", href: "/journal" } }}>
              <CardGrid max={3}>
                {posts.map((p) => (
                  <ImageTile key={p.slug} href={`/journal/${p.slug}`} title={p.title} meta={p.dek} image={p.image} aspect="3:2" />
                ))}
              </CardGrid>
            </Section>
          )}
        </>
      )}

      {related.length > 0 && (
        <Section tone="sandstone" aria-labelledby="related" heading={{ title: "Related by hand", id: "related", action: { label: "All crafts", href: "/crafts" } }}>
          <CardGrid>
            {related.map((c) => <CraftTile key={c.slug} craft={c} />)}
          </CardGrid>
        </Section>
      )}
    </article>
  );
}
