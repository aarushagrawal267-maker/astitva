import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { benchPieces, makerName, makerPlace } from "@/components/artisans/maker-display";
import { NumberedList } from "@/components/atlas";
import { Button, CardGrid, DemoLabel, PageHeader, PieceCard, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { getCraft, getMaker, getMakers, REGION_TBC } from "@/content";

type Params = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return getMakers().map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const maker = getMaker((await params).slug);
  if (!maker) return { title: "Maker not found" };
  const craft = getCraft(maker.craftSlug);
  const { name } = makerName(maker, craft?.name ?? "");
  return {
    title: name,
    description: maker.isHouseWorkshop
      ? `${name}: ${craft?.name ?? "craft"} made for ASTITVA.`
      : maker.isDemo
        ? `${name}: an illustration of a maker's record for ${craft?.name ?? "a craft"}.`
        : `${name}: ${craft?.name ?? "craft"} from ${makerPlace(maker.district, maker.state)}. A verified maker working with the house.`,
  };
}

/**
 * /artisans/[slug] — the Maker's Folio (§3.8.1, §5B.9), on the page system (RESTRUCTURE_PLAN §3–4).
 * Order: who and where (PageHeader), their words, their work, the record, the method, a commission,
 * then a quiet closing line. Blocks without consented content drop out silently.
 */
export default async function MakerFolioPage({ params }: Params) {
  const { slug } = await params;
  const maker = getMaker(slug);
  if (!maker) notFound();
  const craft = getCraft(maker.craftSlug);
  const craftName = craft?.name ?? "";
  const { name, inSentence } = makerName(maker, craftName);
  const place = makerPlace(maker.district, maker.state);
  const fromBench = benchPieces(maker.slug);
  // One of the house's own workshops: named by its craft, region and record still to be confirmed.
  const house = maker.isHouseWorkshop ?? false;
  const steps = craft?.process ?? [];
  // A demonstration record has no words from a maker, so the block stays out until a real one does.
  const words = maker.isDemo ? "" : maker.statement;

  // The portrait when published. Otherwise the header must not repeat the piece shown below it: the
  // craft's own image when it differs from the bench's lead piece, else a detail of that piece, else the
  // whole piece.
  const lead = fromBench[0];
  const where = place ? `, ${place}` : "";
  const leadDetail = lead?.images.details[0];
  const plate = maker.image
    ? { src: maker.image, alt: `${name}, ${craftName}${where}` }
    : craft?.image && craft.image !== lead?.images.hero
      ? { src: craft.image, alt: `${craftName}${where}` }
      : lead && leadDetail
        ? { src: leadDetail, alt: `Detail of ${lead.title}, made at this bench`, caption: `${lead.title}. Detail.` }
        : lead
          ? { src: lead.images.hero, alt: `${lead.title}, made at this bench`, caption: lead.title }
          : { src: craft?.image, alt: `${craftName}${where}` };

  const record = [
    ["Craft", craftName],
    ["Workshop", place || REGION_TBC],
    ["Materials", craft?.materials.join(", ") ?? ""],
    ["Verification", house ? "" : "Identity · Workshop visit · Craft skill · Paid directly"],
  ].filter(([, v]) => v);

  return (
    <article data-testid="maker-folio">
      <PageHeader
        breadcrumb={[{ label: "Makers", href: "/artisans" }]}
        {...(place ? { label: place } : {})}
        title={name}
        {...(maker.isDemo ? { titleAside: <DemoLabel /> } : {})}
        standfirst={house || !place ? craft?.summary : craft ? `At the bench in ${place}. ${craft.summary}` : `At the bench in ${place}.`}
        plate={{ ...plate, fallbackSrc: craft?.image, demo: maker.isDemo }}
        actions={
          <p className="m-0 type-small text-text-muted" data-testid="folio-status">
            {house ? "The house's own workshop" : maker.isDemo ? "Demonstration record" : "Verified"}{maker.since ? ` · Working with the house since ${maker.since}` : ""} · Accepting commissions
          </p>
        }
      />

      {words ? (
        <Section aria-labelledby="words-heading" heading={{ title: "In their words", id: "words-heading" }}>
          <blockquote className="m-0 max-w-[40ch]">
            <p className="m-0 font-serif type-h3 text-heading text-balance">&ldquo;{words}&rdquo;</p>
          </blockquote>
        </Section>
      ) : null}

      {fromBench.length === 1 && lead ? (
        // One piece is given room beside its heading, not left alone in a four-column grid.
        <Section aria-labelledby="bench-heading">
          <Split
            aside={
              <SectionHeading
                id="bench-heading"
                title="From this bench"
                intro={house ? "The piece this workshop made for the house." : "A piece from this bench."}
              />
            }
          >
            <div className="max-w-[24rem]">
              <PieceCard piece={lead} craft={craft} />
            </div>
          </Split>
        </Section>
      ) : fromBench.length ? (
        <Section aria-labelledby="bench-heading" heading={{ title: "From this bench", id: "bench-heading" }}>
          <CardGrid kind="pieces">
            {fromBench.map((p) => (
              <PieceCard key={p.slug} piece={p} craft={craft} />
            ))}
          </CardGrid>
        </Section>
      ) : null}

      <Section aria-labelledby="record-heading" heading={{ title: "The record", id: "record-heading" }}>
        <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {record.map(([k, v]) => (
            <div key={k} className="border-t border-line pt-4">
              <dt className="type-label text-text-muted">{k}</dt>
              <dd className="m-0 mt-2 type-body-l text-pretty">{v}</dd>
            </div>
          ))}
        </dl>
        {maker.isDemo ? <p className="mt-6 mb-0 type-small text-text-muted">An illustration of the record the house keeps for every maker.</p> : null}
      </Section>

      {craft && steps.length ? (
        <Section aria-labelledby="how-heading">
          <Split
            aside={
              <div className="lg:sticky lg:top-32">
                <SectionHeading
                  id="how-heading"
                  label="The method"
                  title="How the work is made"
                  intro={`The stages of ${craft.name}, in the order this bench follows them.`}
                />
                <TextLink href={`/crafts/${craft.slug}`} className="mt-6">More on {craft.name}</TextLink>
              </div>
            }
          >
            <NumberedList items={steps.map((step) => ({ key: step, title: step }))} aria-label={`Stages of ${craft.name}`} />
          </Split>
        </Section>
      ) : null}

      <Section
        tone="sandstone"
        aria-labelledby="commission-heading"
        heading={{
          title: `Commission a piece from ${inSentence}`,
          id: "commission-heading",
          intro: "Tell us what you have in mind. We take it to the bench and come back with what can be made, and when.",
        }}
      >
        <Button asChild>
          <Link href={`/bespoke?artisan=${encodeURIComponent(maker.slug)}`} prefetch={false}>Begin a commission</Link>
        </Button>
      </Section>

      <Section aria-label="About this folio">
        <div className="flex flex-col gap-4 border-t border-line pt-6 md:flex-row md:items-baseline md:justify-between md:gap-12">
          <p className="m-0 max-w-[60ch] type-small text-text-muted">
            {maker.isDemo
              ? "This folio is an illustration. Every maker reviews and approves their own folio before it is published."
              : house
                ? "The house's own workshop. Its region and fuller record will be added here once confirmed."
                : `This folio was reviewed and approved by ${name}.`}
          </p>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <TextLink href="/house/charter">Our charter with makers</TextLink>
            <TextLink href="/artisans">All makers</TextLink>
            <TextLink href="/collaborations?as=artisan">Are you an artisan? Register to collaborate</TextLink>
          </div>
        </div>
      </Section>
    </article>
  );
}
