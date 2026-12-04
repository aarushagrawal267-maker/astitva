import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MakerPlate } from "@/components/artisans/maker-plate";
import { Colophon } from "@/components/heritage/colophon";
import { Container } from "@/components/ui/container";
import { DemoBadge, DemoRibbon } from "@/components/ui/demo-badge";
import { DemoImage } from "@/components/ui/demo-image";
import { Link } from "@/components/ui/link";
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

const inr = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(minor / 100);

/** /artisans/[slug] — the Maker's Folio (§3.8.1, §5B.9). Blocks without consented content drop out silently. */
export default async function MakerFolioPage({ params }: Params) {
  const { slug } = await params;
  const maker = getMaker(slug);
  if (!maker) notFound();
  const [craft, pieces] = [getCraft(maker.craftSlug), getPieces()];
  const craftName = craft?.name ?? "";
  const fromBench = pieces.filter((p) => p.makerSlug === maker.slug);
  const sinceYear = maker.since;

  return (
    <article data-testid="maker-folio">
      {maker.isDemo ? <DemoRibbon /> : null}

      {/* Hero */}
      <Container as="header" className="grid gap-10 pt-12 pb-16 lg:grid-cols-12 lg:items-end lg:pt-20">
        <MakerPlate
          image={maker.image} label={maker.label} craftName={craftName} district={maker.district}
          state={maker.state} since={maker.since} isDemo={maker.isDemo} size="hero" priority
          className="lg:col-span-5"
        />
        <div className="lg:col-span-6 lg:col-start-7">
          {maker.isDemo ? <p className="type-label text-text-muted">Demo Artisan — {craftName} <DemoBadge /></p> : null}
          <h1 className="mt-4 type-display text-ink">{maker.label}</h1>
          <p className="mt-4 type-body-l">{craftName} · {maker.district}, {maker.state}</p>
          <p className="mt-6 type-small text-text-muted" data-testid="folio-status">
            Verified{sinceYear ? ` · Working with the house since ${sinceYear}` : ""} · Accepting commissions
          </p>
        </div>
      </Container>

      {/* In their words */}
      {maker.statement ? (
        <Container as="section" width="text" aria-labelledby="words-heading" className="border-t border-line py-16">
          <h2 id="words-heading" className="type-label text-text-muted">In their words</h2>
          <blockquote className="mt-6 m-0">
            <p className="font-serif type-h2 text-ink">&ldquo;{maker.statement}&rdquo;</p>
          </blockquote>
        </Container>
      ) : null}

      {/* The record */}
      <Container as="section" aria-labelledby="record-heading" className="border-t border-line py-16">
        <h2 id="record-heading" className="type-h3">The record</h2>
        <dl className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="type-label text-text-muted">Craft</dt><dd className="mt-2 type-body-l">{craftName}</dd></div>
          <div><dt className="type-label text-text-muted">Workshop</dt><dd className="mt-2 type-body-l">{maker.district}, {maker.state}</dd></div>
          <div><dt className="type-label text-text-muted">At the bench since</dt><dd className="mt-2 type-body-l">{maker.since || "Year to be confirmed"}</dd></div>
          <div><dt className="type-label text-text-muted">Verification</dt><dd className="mt-2 type-body-l">Identity · Workshop visit · Craft skill · Paid directly</dd></div>
        </dl>
        {maker.isDemo ? <p className="mt-6 type-small text-text-muted">Demonstration record: no real checks stand behind these entries.</p> : null}
      </Container>

      {/* How they work */}
      {craft?.process.length ? (
        <Container as="section" aria-labelledby="how-heading" className="border-t border-line py-16">
          <h2 id="how-heading" className="type-h3">How they work</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {craft.process.map((step, i) => (
              <li key={step} className="border-t border-line-strong pt-4">
                <span className="type-label text-text-muted">{String(i + 1).padStart(2, "0")}</span>
                <p className="mt-2 type-body">{step}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8"><Link href={`/crafts/${craft.slug}`} variant="standalone">More on {craft.name}</Link></p>
        </Container>
      ) : null}

      {/* From this bench */}
      {fromBench.length ? (
        <Container as="section" aria-labelledby="bench-heading" className="border-t border-line py-16">
          <h2 id="bench-heading" className="type-h3">From this bench</h2>
          <ul className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {fromBench.map((p) => (
              <li key={p.slug}>
                <Link href={`/piece/${p.slug}`} variant="plain" className="group block">
                  <div className="relative aspect-[4/5] overflow-hidden bg-sandstone-tint">
                    <DemoImage src={p.images.hero} alt={p.title} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
                    {p.isDemo ? <DemoBadge placement="overlay" className="absolute top-3 left-3" /> : null}
                  </div>
                  <h3 className="mt-4 type-card-title text-ink group-hover:underline">{p.title}</h3>
                </Link>
                <p className="mt-1 type-small text-text-muted">
                  {inr(p.price.amountMinor)} · Made to order, {p.leadWeeks[0]}–{p.leadWeeks[1]} weeks
                </p>
              </li>
            ))}
          </ul>
        </Container>
      ) : null}

      {/* Commission */}
      <section aria-labelledby="commission-heading" className="bg-surface-band py-16">
        <Container className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h2 id="commission-heading" className="type-h2">Commission a piece from {maker.label}</h2>
            <p className="mt-4 max-w-[56ch] type-body">Tell us what you have in mind. We take it to the bench and come back with what can be made, and when.</p>
          </div>
          <p className="lg:col-span-4 lg:text-right">
            <Link href={`/bespoke?artisan=${encodeURIComponent(maker.slug)}`} variant="plain" className="btn btn-primary">Begin a commission</Link>
          </p>
        </Container>
      </section>

      <Container width="text" className="py-16">
        <Colophon label="Folio colophon">
          {maker.isDemo
            ? "This is a demonstration folio. No maker has reviewed it, and it will be replaced by one they approve."
            : `This folio was reviewed and approved by ${maker.label}.`}{" "}
          <Link href="/house/charter">Our charter with makers</Link>
        </Colophon>
        <p className="mt-10"><Link href="/artisans" variant="standalone">All makers</Link></p>
      </Container>
    </article>
  );
}
