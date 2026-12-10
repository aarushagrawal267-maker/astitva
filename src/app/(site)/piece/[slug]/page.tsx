import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import {
  getCategory,
  getCraft,
  getMaker,
  getPiece,
  getPieces,
  inCategory,
  MODEL_IMPRESSION_CAPTION,
  piecePlace,
  REGION_TBC,
} from "@/content";
import type { Piece } from "@/content/types";
import {
  CardGrid,
  DemoLabel,
  PageHeader,
  PieceCard,
  Plate,
  Section,
  Split,
  TextCard,
  TextLink,
} from "@/components/system";
import { PieceGallery, type DepthLayers, type GalleryPlate } from "@/components/piece/piece-gallery";
import { CommissionPanel } from "@/components/piece/commission-panel";
import { MakingLine } from "@/components/piece/making-line";
import { PriceLedger } from "@/components/piece/price-ledger";
import { cmToIn, editionLabel, formatMoney, isCommissioned, isSoldOut } from "@/components/piece/format";
import "@/components/piece/piece.css";

type Params = { slug: string };

/** Up to four other pieces: the same collection first (home or `alsoIn`), then the same craft, then any other. */
function relatedPieces(piece: Piece, all: Piece[]): Piece[] {
  const others = all.filter((p) => p.slug !== piece.slug);
  const sameCategory = others.filter((p) => inCategory(p, piece.category));
  const sameCraft = others.filter((p) => p.craftSlug === piece.craftSlug);
  return [...new Set([...sameCategory, ...sameCraft, ...others])].slice(0, 4);
}

/**
 * The founder's photographed pieces (public/products/<slug>/, CHANGES_DEC10 §6): scripts/products/prepare.mjs
 * splits their hero into two aligned layers for the Photos tab's hover depth effect. Other pieces get none.
 */
function depthLayers(piece: Piece): DepthLayers | null {
  const hero = piece.images.hero;
  if (!/\/products\/[^/]+\/hero\.webp$/.test(hero)) return null;
  return {
    backdrop: hero.replace(/hero\.webp$/, "hero-backdrop.webp"),
    cutout: hero.replace(/hero\.webp$/, "hero-cutout.webp"),
  };
}

export async function generateStaticParams(): Promise<Params[]> {
  const pieces = getPieces();
  return pieces.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const piece = getPiece(slug);
  if (!piece) return { title: "Piece not found" };
  const craft = getCraft(piece.craftSlug);
  const description = `${piece.title} — ${craft?.name ?? "handmade"}, ${editionLabel(piece.edition).toLowerCase()}, made by hand in ${piecePlace(piece) || "India"}.`;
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
  const [craft, maker, category, all] = [getCraft(piece.craftSlug), getMaker(piece.makerSlug), getCategory(piece.category), getPieces()];

  const commissioned = isCommissioned(piece);
  const soldOut = isSoldOut(piece);
  const state = commissioned || soldOut ? "record" : maker ? "offer" : "enquire";
  const craftName = craft?.name ?? "Handmade";
  // "" while the workshop's region is to be confirmed: no stand-in place, no trailing separator.
  const place = piecePlace(piece);
  const makerLabel = maker?.label ?? `A verified ${craftName} master`;
  const priceLabel = formatMoney(piece.price);
  const { h, w, d } = piece.dimensionsCm;
  // The founder's pieces carry estimated sizes until measured (dimensionsConfirmed: false): say so wherever printed.
  const approx = piece.dimensionsConfirmed === false;
  const flat = d <= 1;
  const weight = piece.weightG >= 1000 ? `${(piece.weightG / 1000).toFixed(1)} kg` : `${piece.weightG} g`;

  // The founder's own photographs (CHANGES_DEC10 §6) are of the piece itself, not demonstration renders.
  const photographed = !piece.isDemo;
  const oneOfAKind = piece.edition.kind === "ONE_OF_A_KIND";
  const impressionCaption = piece.modelIsImpression ? MODEL_IMPRESSION_CAPTION : null;
  const credit = photographed
    ? "An ASTITVA photograph"
    : maker
      ? `Photographed in ${maker.district}`
      : "Photographed at the workshop";
  const plates: GalleryPlate[] = [
    {
      src: piece.images.hero,
      alt: photographed ? piece.title : `${piece.title}, front three-quarter view`,
      caption: photographed
        ? oneOfAKind
          ? `The piece itself, made once by hand. ${credit}.`
          : `The piece. Made by hand, so yours will differ a little. ${credit}.`
        : `The piece. Representative image — yours will differ. ${credit}.`,
      chapter: "The piece",
    },
    ...piece.images.details.slice(0, 5).map((src, i) => ({
      src,
      alt: `${piece.title}, detail ${i + 1}`,
      caption: i === 0 ? `Height ${approx ? "approx. " : ""}${h} cm (${cmToIn(h)} in). ${credit}.` : `Surface detail. ${credit}.`,
      chapter: i === 0 ? "In the hand and in a room" : "Marks of the hand",
    })),
  ];

  const related = relatedPieces(piece, all);

  const editionLine =
    piece.edition.kind === "LIMITED" && piece.edition.size
      ? `${piece.edition.taken ?? 0} of ${piece.edition.size} commissioned`
      : null;

  const provenance = [
    { n: "01", t: "The region", b: `${place || REGION_TBC}.` },
    { n: "02", t: "The craft", b: craft?.summary ?? "" },
    {
      n: "03",
      t: maker?.isHouseWorkshop ? "The workshop" : "The maker",
      b: maker?.isHouseWorkshop
        ? `Made in ${maker.label.replace(/^The /, "the ")}.`
        : maker?.statement || "A verified master of the craft.",
    },
    { n: "04", t: "The piece", b: `${piece.materials.join(", ")}. ${editionLabel(piece.edition)}.` },
  ];

  const receive = [
    { n: "01", t: "The piece", b: "With its engraved or tagged serial." },
    { n: "02", t: "Certificate of Provenance", b: "Signed; digital, and a printed card with a QR code." },
    { n: "03", t: "A care card", b: "How to keep this craft well, written for it." },
    { n: "04", t: "The making journal", b: "Updates from the workshop while your piece is made." },
  ];

  const spec: Array<[string, ReactNode]> = [
    ["Craft", `${craftName}${place ? `, ${place}` : ""}`],
    ["Materials", piece.materials.join(", ")],
    ["Dimensions", `${approx ? "Approx. " : ""}H ${h} × W ${w} × D ${d} cm (${cmToIn(h)} × ${cmToIn(w)} × ${cmToIn(d)} in)`],
    ["Weight", weight],
    ["Edition", `${editionLabel(piece.edition)}${editionLine ? ` · ${editionLine}` : ""}`],
    ["Making time", `${piece.leadWeeks[0]}–${piece.leadWeeks[1]} weeks, by hand`],
    ["Natural variation", "Tool marks, tone and size vary slightly from the photographs."],
    [
      "Care",
      <ul key="care">
        {piece.care.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>,
    ],
  ];

  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd(piece, craftName, makerLabel, state === "offer")).replace(
            /</g,
            "\\u003c",
          ),
        }}
      />

      <PageHeader
        breadcrumb={[
          { label: "Collections", href: "/collections" },
          ...(category ? [{ label: category.title, href: `/collections/${category.slug}` }] : []),
        ]}
        label={`${craftName}${place ? ` · ${place}` : ""}`}
        title={piece.title}
        {...(piece.isDemo ? { titleAside: <DemoLabel /> } : {})}
      />

      {/* Gallery on the left (Photos / 3D / 360°), the sticky purchase column on the right. */}
      <Section aria-label="The piece">
        <div className="pc-top">
          <div className="pc-top__gallery">
            <PieceGallery
              title={piece.title}
              plates={plates}
              model={piece.model}
              spin={piece.images.spin}
              heightCm={h}
              widthCm={w}
              depthCm={d}
              dimensionsApprox={approx}
              flat={flat}
              isDemo={piece.isDemo}
              sacred={Boolean(piece.isSacredFigure)}
              impressionCaption={impressionCaption}
              depth={depthLayers(piece)}
            />
          </div>

          <div className="pc-top__buy">
            <div className="pc-buy">
              <p className="pc-edition type-label">
                {editionLabel(piece.edition)}
                {editionLine ? ` · ${editionLine}` : ""}
              </p>

              {commissioned ? (
                <p className="pc-record type-h3">
                  Commissioned by a collector. This page stays as its record.
                </p>
              ) : soldOut ? (
                <p className="pc-record type-h3">
                  All {piece.edition.size} in this edition are commissioned.
                </p>
              ) : (
                <div className="pc-price-block">
                  <p className="pc-price">
                    <span className="sr-only">Price </span>
                    {priceLabel}
                  </p>
                  <p className="pc-price-note type-small">
                    Including GST. Delivery, and any import duties outside India, are shown at checkout.
                  </p>
                  <TextLink href="#ledger">Where the price goes</TextLink>
                  <TextLink href="/contact">
                    Outside India: ask the house
                  </TextLink>
                </div>
              )}

              <CommissionPanel
                slug={piece.slug}
                title={piece.title}
                makerLabel={makerLabel}
                priceLabel={priceLabel}
                leadWeeks={piece.leadWeeks}
                state={state}
              />
              {state !== "record" ? <MakingLine leadWeeks={piece.leadWeeks} /> : null}
              {state === "record" && maker ? (
                <TextLink href={`/bespoke?piece=${piece.slug}&maker=${maker.slug}`} className="mt-6">
                  Commission a variation from {maker.label}
                </TextLink>
              ) : null}
              <section aria-labelledby="maker-heading" className="pc-maker">
                {maker?.image ? (
                  <div className="pc-maker__portrait">
                    <Plate src={maker.image} alt={`Portrait of ${makerLabel}`} aspect="4:5" />
                  </div>
                ) : null}
                <div className="pc-maker__body">
                  <p className="m-0 type-caption">Made by</p>
                  <h2 id="maker-heading" className="pc-maker__name type-card-title">
                    {makerLabel}
                  </h2>
                  {maker ? (
                    place || maker.since ? (
                      <p className="pc-maker__place type-small">
                        {[place, maker.since ? `making since ${maker.since}` : ""].filter(Boolean).join(" · ")}
                      </p>
                    ) : null
                  ) : (
                    <p className="pc-maker__place type-small">Your maker is named once they accept the commission.</p>
                  )}
                  {maker ? <TextLink href={`/artisans/${maker.slug}`}>Meet the maker</TextLink> : null}
                </div>
              </section>
            </div>
          </div>
        </div>
      </Section>

      {/* Below (RESTRUCTURE_PLAN §4): Story, Provenance, Where the price goes, Details, Shipping. */}
      <Section
        id="story"
        aria-labelledby="story-heading"
        heading={{ title: "The story", id: "story-heading" }}
      >
        <Split aside={<p className="m-0 max-w-[44ch] type-body-l">{piece.story}</p>}>
          {maker?.statement.trim() ? (
            <blockquote className="pc-quote">
              <p className="type-h3">“{maker.statement}”</p>
              <footer className="type-small text-[var(--text-muted)]">— {maker.label}, in translation</footer>
            </blockquote>
          ) : null}
        </Split>
      </Section>

      <Section
        id="provenance"
        aria-labelledby="prov-heading"
        heading={{
          title: "Provenance",
          id: "prov-heading",
          ...(craft ? { action: { label: `More on ${craft.name}`, href: `/crafts/${craft.slug}` } } : {}),
        }}
      >
        <CardGrid>
          {provenance.map((s) => (
            <TextCard key={s.n} label={s.n} title={s.t}>
              <p>{s.b}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>

      <Section
        id="ledger"
        aria-labelledby="ledger-heading"
        tone="sandstone"
        heading={{ title: "Where the price goes", id: "ledger-heading" }}
      >
        <PriceLedger piece={piece} />
      </Section>

      <Section
        aria-labelledby="receive-heading"
        heading={{
          title: "What you receive",
          id: "receive-heading",
          action: { label: "How authenticity works", href: "/authenticity" },
        }}
      >
        <CardGrid>
          {receive.map((s) => (
            <TextCard key={s.n} label={s.n} title={s.t}>
              <p>{s.b}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>

      <Section
        id="details"
        aria-labelledby="details-heading"
        heading={{ title: "Details", id: "details-heading" }}
      >
        <Split
          aside={
            <>
              <p className="pc-hand type-body-l">
                In the hand: {weight} of {piece.materials.join(", ").toLowerCase()}. Lift it with both hands
                from the base, never by a projecting edge.
              </p>
              {piece.isDemo ? (
                <p className="pc-hand type-small text-[var(--text-muted)]">
                  New work, made to order for you. Not an antiquity.
                </p>
              ) : null}
            </>
          }
        >
          <dl className="pc-spec">
            {spec.map(([k, v]) => (
              <div key={k} className="pc-spec__row">
                <dt className="type-label">{k}</dt>
                <dd className="type-body">{v}</dd>
              </div>
            ))}
          </dl>
        </Split>
      </Section>

      <Section
        id="shipping"
        aria-labelledby="ship-heading"
        heading={{ title: "Shipping and cancellation", id: "ship-heading" }}
      >
        <div className="pc-disclosures">
          <details className="pc-disclosure" open>
            <summary className="type-body">Delivery</summary>
            <div className="pc-disclosure__body type-body">
              <p>
                Insured, fragile-packed and tracked from the workshop to your door. The delivery cost is
                calculated at checkout.
              </p>
            </div>
          </details>
          <details className="pc-disclosure">
            <summary className="type-body">Outside India</summary>
            <div className="pc-disclosure__body type-body">
              <p>
                Shipped DAP: import duties and taxes are charged by your country&rsquo;s customs and paid by
                you on delivery.
              </p>
              <TextLink href="/contact">Outside India: ask the house</TextLink>
            </div>
          </details>
          <details className="pc-disclosure">
            <summary className="type-body">Cancellation</summary>
            <div className="pc-disclosure__body type-body">
              <p>You can cancel free of charge until the maker accepts the commission.</p>
              <TextLink href="/legal/returns-and-cancellations">Returns and cancellations</TextLink>
            </div>
          </details>
        </div>
      </Section>

      {related.length > 0 && (
        <Section
          aria-labelledby="related-heading"
          heading={{
            title: "More pieces",
            id: "related-heading",
            action: { label: "All pieces", href: "/collections" },
          }}
        >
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
