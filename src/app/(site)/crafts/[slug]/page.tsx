import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { REGION_TBC, getCraft, getCrafts, getJournal, getMakers, getPieces } from "@/content";
import type { Craft, Maker, Piece } from "@/content/types";
import {
  CardGrid,
  PageHeader,
  PieceCard,
  Plate,
  Section,
  SectionHeading,
  Split,
  TextCard,
  TextLink,
} from "@/components/system";
import { ImageTile } from "@/components/catalogue/image-tile";
import {
  CraftTile,
  NotifyForm,
  NumberedList,
  craftPlace,
  craftWithPlace,
  materialCareFor,
  type NumberedItem,
} from "@/components/atlas";
import { MakerCard, MakerPlate, makerName, makerPlace } from "@/components/artisans";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  return getCrafts().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const craft = getCraft((await params).slug);
  if (!craft) return { title: "Craft not found" };
  return {
    title: craft.name,
    description: craft.summary,
    alternates: { canonical: `/crafts/${craft.slug}` },
  };
}

/** Other crafts to close the page: the same family first, then the rest of the atlas, four in all. */
function moreCrafts(craft: Craft, all: Craft[]): Craft[] {
  const others = all.filter((c) => c.slug !== craft.slug);
  return [
    ...others.filter((c) => c.family === craft.family),
    ...others.filter((c) => c.family !== craft.family),
  ].slice(0, 4);
}

/** A whole piece from the maker's bench, the last first, so the workshop is not pictured with the craft's own render or the first piece card. */
function benchWork(maker: Maker, craft: Craft, pieces: Piece[]): { src: string; title: string } | null {
  const bench = pieces.filter((p) => p.makerSlug === maker.slug);
  const piece = [...bench].reverse().find((p) => p.images.hero !== craft.image) ?? bench[0];
  return piece ? { src: piece.images.hero, title: piece.title } : null;
}

/**
 * Craft detail (RESTRUCTURE_PLAN §4): PageHeader with the craft's render, then the craft at a glance,
 * how it is made, who makes it, the pieces, owning a piece, and more crafts.
 */
export default async function CraftPage({ params }: { params: Params }) {
  const { slug } = await params;
  const craft = getCraft(slug);
  if (!craft) notFound();
  const [allCrafts, makers, pieces, journal] = [getCrafts(), getMakers(), getPieces(), getJournal()];
  const masters = makers.filter((m) => m.craftSlug === slug);
  const craftPieces = pieces.filter((p) => p.craftSlug === slug);
  const more = moreCrafts(craft, allCrafts);
  const posts = journal
    .filter((p) => p.body.join(" ").includes(craft.name) || p.title.includes(craft.name))
    .slice(0, 3);
  const withModel = craftPieces.find((p) => p.model);
  const coming = masters.length === 0;
  const place = craftPlace(craft);
  const care = materialCareFor(craft);
  const weeks = craftPieces.map((p) => p.leadWeeks);
  const time = weeks.length
    ? `${Math.min(...weeks.map((w) => w[0]))} to ${Math.max(...weeks.map((w) => w[1]))} weeks, made to order`
    : undefined;

  const facts = (
    [
      ["Region", place || REGION_TBC],
      ["Family", craft.family],
      ["Materials", craft.materials.join(", ")],
      ["Time for one piece", time],
      ["Geographical Indication", craft.giStatus],
    ] satisfies [string, string | undefined][]
  ).filter((f): f is [string, string] => Boolean(f[1]));

  const stages: NumberedItem[] = craft.process.map((s) => ({ key: s, title: s }));
  if (withModel) {
    stages.push({
      key: "3d",
      title: "The finished piece leaves the workshop",
      detail: <TextLink href={`/piece/${withModel.slug}?view=3d`}>Turn the {withModel.title} in 3D</TextLink>,
    });
  }

  return (
    <article>
      <PageHeader
        breadcrumb={[
          { label: "Collections", href: "/collections" },
          { label: "Browse by craft", href: "/collections#crafts" },
        ]}
        {...(place ? { label: place } : {})}
        title={craft.name}
        standfirst={craft.summary}
        plate={{
          src: craft.image,
          alt: craftWithPlace(craft),
          caption: craftWithPlace(craft),
          demo: craft.isDemo,
        }}
        actions={
          coming ? null : (
            <>
              <TextLink href="#pieces">See the pieces</TextLink>
              <TextLink href="#makers">Meet the makers</TextLink>
            </>
          )
        }
      />

      <Section aria-labelledby="glance">
        {/* The header plate is desktop-only; on a phone the craft is seen here, before the facts. */}
        <Plate
          src={craft.image}
          alt={craftWithPlace(craft)}
          aspect="4:5"
          caption={craftWithPlace(craft)}
          demo={craft.isDemo}
          className="mb-12 max-w-[26rem] lg:hidden"
        />
        <Split
          aside={
            <SectionHeading
              id="glance"
              label="The craft"
              title="At a glance"
              intro={`${place ? `${craft.name} belongs to ${place}. These are the facts we hold for it` : `These are the facts we hold for ${craft.name}`}; GI status is stated only as far as it can be checked.`}
            />
          }
        >
          <dl className="m-0 border-b border-line">
            {facts.map(([k, v]) => (
              <div
                key={k}
                className="grid gap-1 border-t border-line py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6"
              >
                <dt className="type-small text-text-muted">{k}</dt>
                <dd className="m-0 type-body text-text">{v}</dd>
              </div>
            ))}
          </dl>
        </Split>
      </Section>

      {coming ? (
        <Section
          aria-labelledby="coming"
          heading={{
            title: "Coming to the house",
            id: "coming",
            intro: "We publish a craft only once a maker has agreed to work with us.",
          }}
        >
          <NotifyForm craftName={craft.name} />
        </Section>
      ) : (
        <>
          <Section tone="sandstone" aria-labelledby="stages">
            <Split
              aside={
                <div className="lg:sticky lg:top-32">
                  <SectionHeading
                    id="stages"
                    label="The method"
                    title="How it is made"
                    intro={`The stages of ${craft.name}, in the order the workshop follows them. Photographs of each stage follow once recorded at the bench.`}
                  />
                </div>
              }
            >
              <NumberedList items={stages} aria-label={`Stages of ${craft.name}`} />
            </Split>
          </Section>

          <Section
            id="makers"
            aria-labelledby="makers-h"
            className="scroll-mt-24"
            heading={{
              label: "Who makes it",
              title: masters.length === 1 ? "The workshop" : "The workshops",
              id: "makers-h",
              action: { label: "All makers", href: "/artisans" },
            }}
          >
            {masters.length === 1 && masters[0] ? (
              <MakerFeature maker={masters[0]} craft={craft} pieces={pieces} />
            ) : (
              <CardGrid>
                {masters.map((m) => (
                  <MakerCard
                    key={m.slug}
                    maker={{
                      slug: m.slug,
                      label: m.label,
                      craftName: craft.name,
                      district: m.district,
                      state: m.state,
                      since: m.since,
                      image: m.image,
                      craftImage: craft.image,
                      isDemo: m.isDemo,
                      isHouseWorkshop: m.isHouseWorkshop ?? false,
                    }}
                  />
                ))}
              </CardGrid>
            )}
          </Section>

          <Section
            id="pieces"
            aria-labelledby="pieces-h"
            className="scroll-mt-24"
            heading={{
              label: "In the collection",
              title: `Pieces in ${craft.name}`,
              id: "pieces-h",
              action: { label: "All pieces", href: "/collections" },
            }}
          >
            {craftPieces.length ? (
              <CardGrid kind="pieces">
                {craftPieces.map((p) => (
                  <PieceCard key={p.slug} piece={p} craft={craft} />
                ))}
              </CardGrid>
            ) : (
              <p className="m-0 type-body text-text-muted">
                No pieces are available just now. A piece can be commissioned from the workshop.
              </p>
            )}
          </Section>

          <Section
            aria-labelledby="owning"
            heading={{ label: "Owning a piece", title: "After it leaves the workshop", id: "owning" }}
          >
            <CardGrid max={3}>
              <TextCard
                label="Care"
                title={`Caring for ${craft.name}`}
                link={{ label: "Read the care guide", href: `/care/${craft.slug}` }}
              >
                <p>{care.cleaning}</p>
              </TextCard>
              <TextCard
                label="Provenance"
                title="Signed and recorded"
                link={{ label: "Verify a piece", href: "/verify" }}
              >
                <p>
                  Every piece carries its maker&apos;s name and a certificate code you can check against the
                  house register.
                </p>
              </TextCard>
              <TextCard
                label="Commission"
                title="Made to your measure"
                link={{ label: "Bespoke commissions", href: "/bespoke" }}
              >
                <p>The same workshop can make a piece to your size, colour or occasion, at its own pace.</p>
              </TextCard>
            </CardGrid>
          </Section>

          {posts.length > 0 && (
            <Section
              aria-labelledby="journal"
              heading={{
                label: "Journal",
                title: "Further reading",
                id: "journal",
                action: { label: "All journal entries", href: "/journal" },
              }}
            >
              <CardGrid max={3}>
                {posts.map((p) => (
                  <ImageTile
                    key={p.slug}
                    href={`/journal/${p.slug}`}
                    title={p.title}
                    meta={p.dek}
                    image={p.image}
                    aspect="3:2"
                  />
                ))}
              </CardGrid>
            </Section>
          )}
        </>
      )}

      {more.length > 0 && (
        <Section
          tone="sandstone"
          aria-labelledby="more"
          heading={{
            label: "Browse by craft",
            title: "More crafts",
            id: "more",
            action: { label: "All crafts", href: "/collections#crafts" },
          }}
        >
          <CardGrid kind="pieces" aria-label="More crafts">
            {more.map((c) => (
              <CraftTile key={c.slug} craft={c} />
            ))}
          </CardGrid>
        </Section>
      )}
    </article>
  );
}

/** One workshop, given room: a 4:5 plate of work from its bench beside its name, place and statement. */
function MakerFeature({ maker, craft, pieces }: { maker: Maker; craft: Craft; pieces: Piece[] }) {
  const { name } = makerName(maker, craft.name);
  const place = makerPlace(maker.district, maker.state);
  const href = `/artisans/${maker.slug}`;
  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-x-6">
      <NextLink
        href={href}
        prefetch={false}
        tabIndex={-1}
        aria-hidden="true"
        className="block max-w-[20rem] sm:max-w-[24rem] lg:col-span-4 lg:max-w-none"
      >
        <MakerPlate
          image={maker.image}
          work={benchWork(maker, craft, pieces)}
          fallbackSrc={craft.image}
          label={maker.label}
          craftName={craft.name}
          district={maker.district}
          state={maker.state}
          since={maker.since}
          isDemo={maker.isDemo}
        />
      </NextLink>
      <div className="lg:col-span-6 lg:col-start-6 lg:self-center">
        <h3 className="m-0 type-h3 text-text text-balance">
          <NextLink href={href} prefetch={false} className="no-underline hover:underline">
            {name}
          </NextLink>
        </h3>
        <p className="mt-2 mb-0 type-small text-text-muted">
          {[craft.name, place].filter(Boolean).join(" · ")}
        </p>
        {maker.statement ? (
          <p className="mt-6 mb-0 max-w-[60ch] type-body-l text-text">{maker.statement}</p>
        ) : null}
        <dl className="mt-8 mb-0 border-b border-line">
          {(
            [
              ["Craft", craft.name],
              ["Workshop", place],
              ["At the bench since", maker.since],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div
                key={k}
                className="grid gap-1 border-t border-line py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6"
              >
                <dt className="type-small text-text-muted">{k}</dt>
                <dd className="m-0 type-body">{v}</dd>
              </div>
            ))}
        </dl>
        <TextLink href={href} className="mt-8">
          Read the maker&apos;s folio
        </TextLink>
      </div>
    </div>
  );
}
