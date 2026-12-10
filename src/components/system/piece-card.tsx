/**
 * PieceCard: the one piece card (RESTRUCTURE_PLAN §3), used everywhere a piece is listed.
 *
 *   Plate 4:5 → title (Card title) → craft · region (Small, --text-muted) → price (tabular).
 *
 * The place comes from piecePlace(): the maker's place, never the demo craft's region, and nothing while
 * it is to be confirmed (the piece page says "Region to be confirmed" once). The plate shows `images.card`: for the founder's
 * pieces their cut-out, standing on the paper plate with a soft contact shadow (catalogue.css).
 *
 * No badges or pills on the image (the site-wide preview notice covers demonstration content), no
 * border, radius, shadow or zoom. One stretched link to the piece plus Save: two tab stops. On a fine
 * pointer the first detail image fades in on hover; elsewhere it is display:none, so (being lazy) it is
 * never downloaded.
 */
import NextLink from "next/link";
import { getCraft, piecePlace } from "@/content";
import type { Craft, Maker, Piece } from "@/content/types";
import { Price } from "@/components/catalogue/price";
import { SaveButton } from "@/components/catalogue/save-button";
import { DemoImage } from "@/components/ui/demo-image";
import { cn } from "@/lib/cn";
import { imageSrcSet } from "./image-variants";
import "@/components/catalogue/catalogue.css";

/** Card width in CardGrid: two columns below 1024 px, three to 1280 px, four above. */
const CARD_SIZES = "(max-width: 63.99rem) 45vw, (max-width: 79.99rem) 30vw, 22vw";

export interface PieceCardProps {
  piece: Piece;
  /** Looked up from the content layer when not passed. */
  craft?: Craft | null | undefined;
  /** Accepted for compatibility; the card does not show the maker (its place comes from piecePlace()). */
  maker?: Maker | null | undefined;
  /** Accepted for compatibility; there is one card style. */
  variant?: "standard" | "feature";
  priority?: boolean;
  /** Hide the Save control (e.g. inside the bag). */
  saveable?: boolean;
  /**
   * Level of the title heading: one below the heading the grid sits under, so the outline never skips
   * a level (H3 under a section's H2 by default; H2 where the grid sits straight under the page's H1).
   */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function soldToCollector(p: Piece): boolean {
  const { kind, size, taken = 0 } = p.edition;
  if (kind === "ONE_OF_A_KIND") return taken >= 1;
  if (kind === "LIMITED" && size !== undefined) return taken >= size;
  return false;
}

export function PieceCard({ piece, craft, priority = false, saveable = true, headingLevel = 3, className }: PieceCardProps) {
  const Title = `h${headingLevel}` as const;
  const c = craft ?? getCraft(piece.craftSlug);
  const place = piecePlace(piece);
  const meta = [c?.name, place].filter(Boolean).join(" · ");
  const titleId = `piece-${piece.slug}-title`;
  const hero = piece.images.card || piece.images.hero || c?.image || "";
  const cutout = !piece.isDemo && !!piece.images.card && piece.images.card === piece.images.cutout;
  const heroSrcSet = imageSrcSet(hero);
  const second = piece.images.details[0];
  return (
    <article className={cn("sys-card", className)} aria-labelledby={titleId} data-piece={piece.slug}>
      <div className={cn("sys-card__plate", cutout ? "cat-mount-cutout" : !piece.isDemo && "cat-mount-photo")}>
        <DemoImage
          src={hero}
          alt={piece.title}
          caption={piece.title}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          {...(heroSrcSet ? { srcSet: heroSrcSet, sizes: CARD_SIZES } : {})}
          className="sys-card__img"
        />
        {second ? (
          <DemoImage src={second} alt="" aria-hidden="true" loading="lazy" decoding="async" className="sys-card__img sys-card__img--second" />
        ) : null}
        {saveable ? <SaveButton slug={piece.slug} title={piece.title} /> : null}
      </div>
      <div className="sys-card__body">
        <Title className="sys-card__title type-card-title" id={titleId}>
          <NextLink href={`/piece/${piece.slug}`} prefetch={false} className="sys-card__link">
            {piece.title}
          </NextLink>
        </Title>
        {meta ? <p className="sys-card__meta">{meta}</p> : null}
        <p className="sys-card__price">
          {soldToCollector(piece) ? <span>In a private collection</span> : <Price value={piece.price} from={false} />}
        </p>
      </div>
    </article>
  );
}
