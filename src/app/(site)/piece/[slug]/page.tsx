import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCraft, getMaker, getPiece, getPieces } from "@/content";
import type { Piece } from "@/content/types";
import { CardGrid, DemoLabel, PageHeader, PieceCard, Plate, Section, TextCard, TextLink } from "@/components/system";
import { PieceGallery, Open3DLink, type GalleryPlate } from "@/components/piece/piece-gallery";
import { CommissionPanel } from "@/components/piece/commission-panel";
import { MakingLine } from "@/components/piece/making-line";
import { PriceLedger } from "@/components/piece/price-ledger";
import { cmToIn, editionLabel, formatMoney, isCommissioned, isSoldOut } from "@/components/piece/format";
type Params = { slug: string };

export async function generateStaticParams(): Promise<Params[]> {
  const pieces = getPieces();
  return pieces.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const piece = getPiece(slug);
  if (!piece) return { title: "Piece not found" };
  const craft = getCraft(piece.craftSlug);
  const description = `${piece.title} — ${craft?.name ?? "handmade"}, ${editionLabel(piece.edition).toLowerCase()}, made by hand in ${craft?.region ?? "India"}.`;
  return {
    title: piece.title,
    description,
    alternates: { canonical: `/piece/${piece.slug}` },
    openGraph: { title: piece.title, description, images: [{ url: piece.images.hero, alt: piece.title }] },
  };
}

function jsonLd(piece: Piece, craftName: string, makerLabel: string, offered: boolean) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: piece.title,
    image: [piece.images.hero, ...piece.images.details],
    description: piece.story,
    material: piece.materials.join(", "),
    category: craftName,
    brand: { "@type": "Brand", name: "ASTITVA" },
    manufacturer: { "@type": "Person", name: makerLabel },
    ...(offered && {
      offers: {
        "@type": "Offer",
        price: (piece.price.amountMinor / 100).toFixed(0),
        priceCurrency: piece.price.currency,
        availability: "https://schema.org/PreOrder",
        url: `/piece/${piece.slug}`,
      },
    }),
  };
}

export default async function PiecePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const piece = getPiece(slug);
  if (!piece) notFound();
  const [craft, maker, all] = [getCraft(piece.craftSlug), getMaker(piece.makerSlug), getPieces()];

  const commissioned = isCommissioned(piece);
  const soldOut = isSoldOut(piece);
  const state = commissioned || soldOut ? "record" : maker ? "offer" : "enquire";
  const craftName = craft?.name ?? "Handmade";
  const place = craft ? `${maker?.district ?? craft.region}, ${craft.state}` : "";
  const makerLabel = maker?.label ?? `A verified ${craftName} master`;
  const priceLabel = formatMoney(piece.price);
  const { h, w, d } = piece.dimensionsCm;

  const credit = maker ? `Photographed in ${maker.district}` : "Photographed at the workshop";
  const plates: GalleryPlate[] = [
    { src: piece.images.hero, alt: `${piece.title}, front three-quarter view`, caption: `Representative image — your piece will differ. ${credit}.`, chapter: "The piece" },
    ...piece.images.details.slice(0, 5).map((src, i) => ({
      src,
      alt: `${piece.title}, detail ${i + 1}`,
      caption: i === 0 ? `Height ${h} cm (${cmToIn(h)} in). ${credit}.` : `Detail ${i}. ${credit}.`,
      chapter: i === 0 ? "In the hand and in a room" : "Marks of the hand",
    })),
  ];

  const related = all
    .filter((p) => p.slug !== piece.slug && (p.craftSlug === piece.craftSlug || p.makerSlug === piece.makerSlug))
    .slice(0, 4);

  const editionLine =
    piece.edition.kind === "LIMITED" && piece.edition.size
      ? `${piece.edition.taken ?? 0} of ${piece.edition.size} commissioned`
      : null;

  const provenance = [
    { n: "01", t: "The region", b: craft ? `${craft.region}, ${craft.state}.` : "India." },
    { n: "02", t: "The craft", b: craft?.summary ?? "" },
    { n: "03", t: "The maker", b: maker?.statement ?? "A verified master of the craft." },
    { n: "04", t: "The piece", b: `${piece.materials.join(", ")}. ${editionLabel(piece.edition)}.` },
  ];

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(piece, craftName, makerLabel, state === "offer")).replace(/</g, "\\u003c") }} />

      <PageHeader
        breadcrumb={[{ label: "Collection", href: "/collections" }, ...(craft ? [{ label: craft.name, href: `/crafts/${craft.slug}` }] : [])]}
        label={`${craftName}${place ? ` · ${place}` : ""}`}
        title={piece.title}
        {...(piece.isDemo ? { titleAside: <DemoLabel /> } : {})}
      />

      {/* Gallery on the left (Photos / 3D / 360), the sticky purchase column on the right. */}
      <Section aria-label="The piece">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-6">
          <div className="lg:col-span-6">
            <PieceGallery title={piece.title} plates={plates} model={piece.model} spin={piece.images.spin} heightCm={h} isDemo={piece.isDemo} />
          </div>

          <div className="lg:col-span-5 lg:col-start-8">
            <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:pb-6 [scrollbar-width:thin]">
              <p className="m-0 type-small text-text-muted">
                {editionLabel(piece.edition)}
                {editionLine ? ` · ${editionLine}` : ""}
              </p>

              <nav aria-label="Provenance" className="type-small text-text-muted">
                <a className="link" href="#maker">Maker</a> · <a className="link" href="#provenance">Craft</a> · <a className="link" href="#provenance">Region</a> · <a className="link" href="#story">Story</a> · <a className="link" href="#details">Piece</a>
              </nav>

              <section id="maker" aria-labelledby="maker-heading" className="flex gap-4 border-y border-line py-5">
                <div className="w-[72px] shrink-0">
                  <Plate src={maker?.image} fallbackSrc={craft?.image ?? piece.images.hero} alt={maker?.image ? `Portrait of ${makerLabel}` : `${craftName}, ${craft?.region ?? "India"}`} aspect="4:5" />
                </div>
                <div className="flex min-w-0 flex-col items-start gap-2">
                  <h2 id="maker-heading" className="m-0 type-card-title">{makerLabel}</h2>
                  <p className="m-0 type-small text-text-muted">
                    {maker ? `${maker.district}, ${maker.state}${maker.since ? ` · making since ${maker.since}` : ""}` : "Your maker is named once they accept the commission."}
                  </p>
                  {maker && <TextLink href={`/artisans/${maker.slug}`}>Meet the maker</TextLink>}
                  {piece.model && <Open3DLink />}
                </div>
              </section>

              {commissioned ? (
                <p className="m-0 font-serif type-h3">Commissioned by a collector. This page stays as its record.</p>
              ) : soldOut ? (
                <p className="m-0 font-serif type-h3">All {piece.edition.size} in this edition are commissioned.</p>
              ) : (
                <div className="flex flex-col items-start gap-1">
                  <p className="m-0 font-[family-name:var(--font-mono)] text-[length:var(--text-h3)] tabular-nums">{priceLabel}</p>
                  <p className="m-0 type-small text-text-muted">GST included.</p>
                  <TextLink href="#ledger">Where the price goes</TextLink>
                </div>
              )}

              <CommissionPanel slug={piece.slug} title={piece.title} makerLabel={makerLabel} priceLabel={priceLabel} state={state} />
              {state !== "record" && <MakingLine piece={piece} />}
              {state === "record" && maker && (
                <TextLink href={`/bespoke?piece=${piece.slug}&maker=${maker.slug}`}>Commission a variation from {maker.label}</TextLink>
              )}
            </div>
          </div>
        </div>
      </Section>

      {/* Sections below (RESTRUCTURE_PLAN §4): Story, Provenance, Where the price goes, Details, Shipping. */}
      <Section id="story" aria-labelledby="story-heading" className="scroll-mt-28" heading={{ title: "The story", id: "story-heading" }}>
        <p className="m-0 max-w-[60ch] type-body-l">{piece.story}</p>
        {maker && (
          <blockquote className="mt-8 mb-0 max-w-[48ch] border-l-2 border-[var(--color-wine)] pl-6">
            <p className="m-0 font-serif type-h3">“{maker.statement}”</p>
            <footer className="mt-2 type-small text-text-muted">— {maker.label}, in translation</footer>
          </blockquote>
        )}
      </Section>

      <Section
        id="provenance"
        aria-labelledby="prov-heading"
        className="scroll-mt-28"
        heading={{ title: "Provenance", id: "prov-heading", ...(craft ? { action: { label: `More on ${craft.name}`, href: `/crafts/${craft.slug}` } } : {}) }}
      >
        <CardGrid>
          {provenance.map((s) => (
            <TextCard key={s.n} label={s.n} title={s.t}>
              <p>{s.b}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>

      <Section id="ledger" aria-labelledby="ledger-heading" className="scroll-mt-28" tone="sandstone" heading={{ title: "Where the price goes", id: "ledger-heading" }}>
        <PriceLedger piece={piece} />
      </Section>

      <Section aria-labelledby="receive-heading" heading={{ title: "What you receive", id: "receive-heading", action: { label: "How authenticity works", href: "/authenticity" } }}>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:max-w-[56rem]">
          {["The piece, with its engraved or tagged serial", "A signed Certificate of Provenance — digital and a printed card with QR", "A care card for this craft", "The making journal, with updates during production"].map((x) => (
            <li key={x} className="border-t border-line pt-3">{x}</li>
          ))}
        </ul>
      </Section>

      <Section id="details" aria-labelledby="details-heading" className="scroll-mt-28" heading={{ title: "Details", id: "details-heading" }}>
        <p className="m-0 max-w-[60ch]">
          In the hand: {piece.weightG >= 1000 ? `${(piece.weightG / 1000).toFixed(1)} kg` : `${piece.weightG} g`} — {piece.materials.join(", ").toLowerCase()}. Lift it with both hands from the base, never by a projecting edge.
        </p>
        <dl className="mt-6 mb-0 grid max-w-[56rem] grid-cols-[minmax(8rem,auto)_1fr] gap-x-8 gap-y-3 type-small">
          <dt className="text-text-muted">Materials</dt><dd className="m-0">{piece.materials.join(", ")}</dd>
          <dt className="text-text-muted">Dimensions</dt><dd className="m-0">H {h} × W {w} × D {d} cm ({cmToIn(h)} × {cmToIn(w)} × {cmToIn(d)} in)</dd>
          <dt className="text-text-muted">Weight</dt><dd className="m-0">{piece.weightG} g</dd>
          <dt className="text-text-muted">Natural variation</dt><dd className="m-0">Made by hand: tool marks, tone and size vary slightly from the photographs.</dd>
          <dt className="text-text-muted">Care</dt><dd className="m-0"><ul className="m-0 p-0 list-none">{piece.care.map((c) => <li key={c}>{c}</li>)}</ul></dd>
        </dl>
      </Section>

      <Section aria-labelledby="ship-heading" heading={{ title: "Shipping and cancellation", id: "ship-heading" }}>
        <p className="m-0 max-w-[60ch]">Insured, fragile-packed and tracked; delivery cost is calculated at checkout. Outside India, shipped DAP: import duties and taxes are charged by your country&rsquo;s customs and paid by you on delivery.</p>
        <p className="mt-4 mb-0 max-w-[60ch]">You can cancel free of charge until the maker accepts the commission.</p>
        <TextLink href="/legal/returns-and-cancellations" className="mt-4">Returns and cancellations</TextLink>
      </Section>

      {related.length > 0 && (
        <Section aria-labelledby="related-heading" heading={{ title: "By the same hand, and the same craft", id: "related-heading", action: { label: "All pieces", href: "/collections" } }}>
          <CardGrid kind="pieces">
            {related.map((p) => (
              <PieceCard key={p.slug} piece={p} />
            ))}
          </CardGrid>
        </Section>
      )}
    </article>
  );
}
