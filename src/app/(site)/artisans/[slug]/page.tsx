import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Colophon } from "@/components/heritage/colophon";
import { Button, CardGrid, DemoLabel, PageHeader, PieceCard, Section, TextLink } from "@/components/system";
import { getCraft, getMaker, getMakers, getPieces } from "@/content";

type Params = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return getMakers().map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const maker = getMaker((await params).slug);
  if (!maker) return { title: "Maker not found" };
  const craft = getCraft(maker.craftSlug);
  return {
    title: maker.label,
    description: `${maker.label} — ${craft?.name ?? "craft"}, ${maker.district}, ${maker.state}. A verified maker working with the house.`,
  };
}

/**
 * /artisans/[slug] — the Maker's Folio (§3.8.1, §5B.9), on the page system (RESTRUCTURE_PLAN §3–4).
 * Blocks without consented content drop out silently.
 */
export default async function MakerFolioPage({ params }: Params) {
  const { slug } = await params;
  const maker = getMaker(slug);
  if (!maker) notFound();
  const [craft, pieces] = [getCraft(maker.craftSlug), getPieces()];
  const craftName = craft?.name ?? "";
  const fromBench = pieces.filter((p) => p.makerSlug === maker.slug);
  const sinceYear = maker.since;

  // The portrait when published; otherwise a whole piece from this bench (never a crop), then the craft's render.
  const lead = fromBench[0];
  const plate = maker.image
    ? { src: maker.image, alt: `${maker.label}, ${craftName}, ${maker.district}, ${maker.state}` }
    : lead
      ? { src: lead.images.hero, alt: `${lead.title}, made at this bench`, caption: lead.title }
      : { src: craft?.image, alt: `${craftName}, ${maker.district}, ${maker.state}` };

  return (
    <article data-testid="maker-folio">
      <PageHeader
        breadcrumb={[{ label: "Makers", href: "/artisans" }]}
        label={craftName}
        title={maker.label}
        {...(maker.isDemo ? { titleAside: <DemoLabel /> } : {})}
        standfirst={`${craftName} · ${maker.district}, ${maker.state}`}
        plate={{ ...plate, fallbackSrc: craft?.image, demo: maker.isDemo }}
        actions={
          <p className="m-0 type-small text-text-muted" data-testid="folio-status">
            Verified{sinceYear ? ` · Working with the house since ${sinceYear}` : ""} · Accepting commissions
          </p>
        }
      />

      {maker.statement ? (
        <Section aria-labelledby="words-heading" heading={{ title: "In their words", id: "words-heading" }}>
          <blockquote className="m-0 max-w-[40ch]">
            <p className="m-0 font-serif type-h3 text-ink">&ldquo;{maker.statement}&rdquo;</p>
          </blockquote>
        </Section>
      ) : null}

      <Section aria-labelledby="record-heading" heading={{ title: "The record", id: "record-heading" }}>
        <dl className="m-0 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border-t border-line pt-4"><dt className="type-label text-text-muted">Craft</dt><dd className="m-0 mt-2 type-body-l">{craftName}</dd></div>
          <div className="border-t border-line pt-4"><dt className="type-label text-text-muted">Workshop</dt><dd className="m-0 mt-2 type-body-l">{maker.district}, {maker.state}</dd></div>
          <div className="border-t border-line pt-4"><dt className="type-label text-text-muted">At the bench since</dt><dd className="m-0 mt-2 type-body-l">{maker.since || "Year to be confirmed"}</dd></div>
          <div className="border-t border-line pt-4"><dt className="type-label text-text-muted">Verification</dt><dd className="m-0 mt-2 type-body-l">Identity · Workshop visit · Craft skill · Paid directly</dd></div>
        </dl>
        {maker.isDemo ? <p className="mt-6 mb-0 type-small text-text-muted">Demonstration record: no real checks stand behind these entries.</p> : null}
      </Section>

      {craft?.process.length ? (
        <Section
          aria-labelledby="how-heading"
          heading={{ title: "How they work", id: "how-heading", action: { label: `More on ${craft.name}`, href: `/crafts/${craft.slug}` } }}
        >
          <ol className="m-0 grid list-none gap-6 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {craft.process.map((step, i) => (
              <li key={step} className="border-t border-line-strong pt-4">
                <span className="type-label text-text-muted">{String(i + 1).padStart(2, "0")}</span>
                <p className="mt-2 mb-0 type-body">{step}</p>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {fromBench.length ? (
        <Section aria-labelledby="bench-heading" heading={{ title: "From this bench", id: "bench-heading" }}>
          <CardGrid kind="pieces">
            {fromBench.map((p) => (
              <PieceCard key={p.slug} piece={p} craft={craft} />
            ))}
          </CardGrid>
        </Section>
      ) : null}

      <Section
        tone="sandstone"
        aria-labelledby="commission-heading"
        heading={{
          title: `Commission a piece from ${maker.label}`,
          id: "commission-heading",
          intro: "Tell us what you have in mind. We take it to the bench and come back with what can be made, and when.",
        }}
      >
        <Button asChild>
          <Link href={`/bespoke?artisan=${encodeURIComponent(maker.slug)}`} prefetch={false}>Begin a commission</Link>
        </Button>
      </Section>

      <Section aria-labelledby="colophon-heading" heading={{ title: "Colophon", id: "colophon-heading", action: { label: "All makers", href: "/artisans" } }}>
        <Colophon label="Folio colophon">
          {maker.isDemo
            ? "This is a demonstration folio. No maker has reviewed it, and it will be replaced by one they approve."
            : `This folio was reviewed and approved by ${maker.label}.`}{" "}
          <TextLink href="/house/charter" plain>Our charter with makers</TextLink>
        </Colophon>
      </Section>
    </article>
  );
}
