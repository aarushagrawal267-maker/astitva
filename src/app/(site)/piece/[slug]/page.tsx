import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCraft, getMaker, getPiece, getPieces } from "@/content";
import type { Piece } from "@/content/types";
import { DemoBadge, DemoRibbon } from "@/components/ui";
import { PieceGallery, Open3DLink, type GalleryPlate } from "@/components/piece/piece-gallery";
import { CommissionPanel } from "@/components/piece/commission-panel";
import { MakingLine } from "@/components/piece/making-line";
import { PriceLedger } from "@/components/piece/price-ledger";
import { cmToIn, editionLabel, formatMoney, isCommissioned, isSoldOut } from "@/components/piece/format";

import { DemoImage } from "@/components/ui/demo-image";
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

  return (
    <article className="pb-32">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(piece, craftName, makerLabel, state === "offer")).replace(/</g, "\\u003c") }} />
      {piece.isDemo && <DemoRibbon />}

      <nav aria-label="Breadcrumb" className="container-content pt-6 text-[length:var(--text-caption)] text-[var(--color-text-muted)]">
        <ol className="flex gap-2">
          <li><Link className="link" href="/collections/all">Pieces</Link> <span aria-hidden="true">/</span></li>
          {craft && <li><Link className="link" href={`/crafts/${craft.slug}`}>{craft.name}</Link> <span aria-hidden="true">/</span></li>}
          <li aria-current="page">{piece.title}</li>
        </ol>
      </nav>

      {/* The Object Room: plates in columns 1–7, label column 9–12 (§5B.7). */}
      <div className="container-content mt-6 grid gap-10 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <PieceGallery title={piece.title} plates={plates} model={piece.model} spin={piece.images.spin} heightCm={h} isDemo={piece.isDemo} />
          <section aria-labelledby="in-hand-heading" className="mt-12 border-t border-[var(--color-line)] pt-6">
            <h2 id="in-hand-heading" className="text-[length:var(--text-label)] uppercase tracking-[0.12em] text-[var(--color-text-muted)]">In the hand</h2>
            <p className="mt-2 max-w-[60ch]">
              {piece.weightG >= 1000 ? `${(piece.weightG / 1000).toFixed(1)} kg` : `${piece.weightG} g`} — {piece.materials.join(", ").toLowerCase()}. Lift it with both hands from the base, never by a projecting edge.
            </p>
          </section>
        </div>

        <div className="lg:col-span-4 lg:col-start-9">
          <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:pb-6 [scrollbar-width:thin]">
            <p className="text-[length:var(--text-label)] uppercase tracking-[0.14em] text-[var(--color-text-muted)]">
              {craftName}{place && ` · ${place}`}
            </p>
            <div>
              <h1 className="font-[family-name:var(--font-serif)] text-[length:var(--text-piece-title)] leading-[var(--text-piece-title--line-height)]">
                {piece.title}
              </h1>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[length:var(--text-small)]">
                <span className="badge badge-edition">{editionLabel(piece.edition)}</span>
                {editionLine && <span>{editionLine}</span>}
                {piece.isDemo && <DemoBadge />}
              </p>
            </div>

            <nav aria-label="Provenance" className="text-[length:var(--text-caption)] text-[var(--color-text-muted)]">
              <a className="link" href="#maker">Maker</a> · <a className="link" href="#provenance">Craft</a> · <a className="link" href="#provenance">Region</a> · <a className="link" href="#story">Story</a> · <a className="link" href="#details">Piece</a>
            </nav>

            <section id="maker" aria-labelledby="maker-heading" className="flex gap-4 border-y border-[var(--color-line)] py-5">
              {maker?.image ? (
                <DemoImage src={maker.image} alt={`Portrait of ${maker.label}`} width={72} height={90} className="h-[90px] w-[72px] shrink-0 object-cover" loading="lazy" />
              ) : (
                <span aria-hidden="true" className="h-[90px] w-[72px] shrink-0 bg-[var(--color-sandstone-tint)]" />
              )}
              <div className="min-w-0">
                <h2 id="maker-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h4)]">{makerLabel}</h2>
                <p className="text-[length:var(--text-small)] text-[var(--color-text-muted)]">
                  {maker ? `${maker.district}, ${maker.state}${maker.since ? ` · making since ${maker.since}` : ""}` : "Your maker is named once they accept the commission."}
                </p>
                {maker && <Link className="link link-standalone mt-2 inline-block" href={`/artisans/${maker.slug}`}>Meet the maker</Link>}
                {piece.model && <div><Open3DLink /></div>}
              </div>
            </section>

            {commissioned ? (
              <p className="font-[family-name:var(--font-serif)] text-[length:var(--text-h4)]">Commissioned by a collector. This page stays as its record.</p>
            ) : soldOut ? (
              <p className="font-[family-name:var(--font-serif)] text-[length:var(--text-h4)]">All {piece.edition.size} in this edition are commissioned.</p>
            ) : (
              <div>
                <p className="font-[family-name:var(--font-mono)] text-[length:var(--text-h3)] tabular-nums">{priceLabel}</p>
                <p className="text-[length:var(--text-small)] text-[var(--color-text-muted)]">
                  GST included. <a className="link" href="#ledger">Where the price goes →</a>
                </p>
              </div>
            )}

            <CommissionPanel slug={piece.slug} title={piece.title} makerLabel={makerLabel} priceLabel={priceLabel} state={state} />
            {state !== "record" && <MakingLine piece={piece} />}
            {state === "record" && maker && (
              <Link className="link link-standalone" href={`/bespoke?piece=${piece.slug}&maker=${maker.slug}`}>Commission a variation from {maker.label}</Link>
            )}
          </div>
        </div>
      </div>

      {/* Chapters below (§3.4.2 order). */}
      <div className="container-content mt-24 grid gap-24 lg:grid-cols-12">
        <section id="provenance" aria-labelledby="prov-heading" className="scroll-mt-28 lg:col-span-8">
          <h2 id="prov-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h2)]">Provenance</h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2">
            {[
              { n: "01", t: "The region", b: craft ? `${craft.region}, ${craft.state}.` : "India." },
              { n: "02", t: "The craft", b: craft?.summary ?? "" },
              { n: "03", t: "The maker", b: maker?.statement ?? "A verified master of the craft." },
              { n: "04", t: "The piece", b: `${piece.materials.join(", ")}. ${editionLabel(piece.edition)}.` },
            ].map((s) => (
              <li key={s.n} className="border-t border-[var(--color-line-strong)] pt-4">
                <span aria-hidden="true" className="font-[family-name:var(--font-mono)] text-[var(--color-wine)]">{s.n}</span>
                <h3 className="mt-1 font-[family-name:var(--font-serif)] text-[length:var(--text-h4)]">{s.t}</h3>
                <p className="mt-2 text-[var(--color-text-muted)]">{s.b}</p>
              </li>
            ))}
          </ol>
          {craft && <Link className="link link-standalone mt-8 inline-block" href={`/crafts/${craft.slug}`}>More on {craft.name}</Link>}
        </section>

        <section id="story" aria-labelledby="story-heading" className="scroll-mt-28 lg:col-span-7">
          <h2 id="story-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h2)]">The story</h2>
          <p className="mt-6 text-[length:var(--text-body-l)]">{piece.story}</p>
          {maker && (
            <blockquote className="mt-8 border-l-2 border-[var(--color-wine)] pl-6 font-[family-name:var(--font-serif)] text-[length:var(--text-h4)]">
              <p>“{maker.statement}”</p>
              <footer className="mt-2 font-[family-name:var(--font-sans)] text-[length:var(--text-caption)] text-[var(--color-text-muted)]">— {maker.label}, in translation</footer>
            </blockquote>
          )}
        </section>

        <div className="lg:col-span-8"><PriceLedger piece={piece} /></div>

        <section aria-labelledby="receive-heading" className="lg:col-span-8">
          <h2 id="receive-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h2)]">What you receive</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {["The piece, with its engraved or tagged serial", "A signed Certificate of Provenance — digital and a printed card with QR", "A care card for this craft", "The making journal, with updates during production"].map((x) => (
              <li key={x} className="border-t border-[var(--color-line)] pt-3">{x}</li>
            ))}
          </ul>
          <Link className="link link-standalone mt-6 inline-block" href="/authenticity">How authenticity works</Link>
        </section>

        <section id="details" aria-labelledby="details-heading" className="scroll-mt-28 lg:col-span-8">
          <h2 id="details-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h2)]">Details</h2>
          <dl className="mt-6 grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-8 gap-y-3 text-[length:var(--text-small)]">
            <dt className="text-[var(--color-text-muted)]">Materials</dt><dd>{piece.materials.join(", ")}</dd>
            <dt className="text-[var(--color-text-muted)]">Dimensions</dt><dd>H {h} × W {w} × D {d} cm ({cmToIn(h)} × {cmToIn(w)} × {cmToIn(d)} in)</dd>
            <dt className="text-[var(--color-text-muted)]">Weight</dt><dd>{piece.weightG} g</dd>
            <dt className="text-[var(--color-text-muted)]">Natural variation</dt><dd>Made by hand: tool marks, tone and size vary slightly from the photographs.</dd>
            <dt className="text-[var(--color-text-muted)]">Care</dt><dd><ul>{piece.care.map((c) => <li key={c}>{c}</li>)}</ul></dd>
          </dl>
        </section>

        <section aria-labelledby="ship-heading" className="lg:col-span-8">
          <h2 id="ship-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h2)]">Shipping and cancellation</h2>
          <p className="mt-6 max-w-[60ch]">Insured, fragile-packed and tracked; delivery cost is calculated at checkout. Outside India, shipped DAP: import duties and taxes are charged by your country&rsquo;s customs and paid by you on delivery.</p>
          <p className="mt-4 max-w-[60ch]">You can cancel free of charge until the maker accepts the commission. <Link className="link" href="/legal/returns-and-cancellations">Returns and cancellations</Link></p>
        </section>

        {related.length > 0 && (
          <section aria-labelledby="related-heading" className="lg:col-span-12">
            <h2 id="related-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h2)]">By the same hand, and the same craft</h2>
            <ul className="mt-8 grid grid-cols-2 gap-6 lg:grid-cols-4">
              {related.map((p) => (
                <li key={p.slug}>
                  <Link href={`/piece/${p.slug}`} className="group block">
                    <span className="relative block bg-[var(--color-paper)]">
                      <DemoImage src={p.images.hero} alt="" loading="lazy" width={600} height={750} className="aspect-[4/5] w-full object-contain" />
                      {p.isDemo && <DemoBadge placement="overlay" className="absolute left-2 top-2" />}
                    </span>
                    <span className="mt-3 block font-[family-name:var(--font-serif)] group-hover:underline">{p.title}</span>
                    <span className="block text-[length:var(--text-small)] text-[var(--color-text-muted)]">{isCommissioned(p) ? "Commissioned" : formatMoney(p.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
