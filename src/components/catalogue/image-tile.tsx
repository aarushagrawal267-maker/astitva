/**
 * ImageTile: the imaged card for everything that is not a piece (collections, crafts, journal
 * entries). Built like the PieceCard so a grid reads as one system: Plate → title (Card title) → one
 * line of meta (Small). One stretched link, no badges. Sits in a CardGrid.
 *
 * `variant="feature"` is the premium category tile on /collections (CHANGES_DEC10 §1): the light image
 * plate inside a gold hairline mount on a raised burgundy ground, a cream serif title and a gold cue.
 * (/collections now uses the default card, as Home does; the variant stays for other callers.)
 *
 * `mount` is for the house's own pieces: `photo` sets a photograph in an ivory mount, `cutout` stands a
 * transparent cut-out on the paper plate with a soft contact shadow, as the PieceCard does.
 */
import NextLink from "next/link";
import { Plate, type PlateAspect } from "@/components/system/plate";
import { cn } from "@/lib/cn";
import "./catalogue.css";

export interface ImageTileProps {
  href: string;
  title: string;
  meta?: string | undefined;
  image?: string | null | undefined;
  /** The craft's render, used when `image` is empty so the plate is never blank. */
  fallbackSrc?: string | null | undefined;
  alt?: string;
  aspect?: PlateAspect;
  priority?: boolean;
  /** Heading level; H3 by default (tiles sit under a section's H2). */
  as?: "h2" | "h3";
  /** `card` (default) for grids of crafts and entries; `feature` for the large category tiles. */
  variant?: "card" | "feature";
  /** A short gold cue under a feature tile's meta, such as "Explore the collection". Decorative: the title is the link. */
  cue?: string | undefined;
  /**
   * For the house's own pieces (isDemo false): `photo` sets a photograph in an ivory mount; `cutout`
   * stands a transparent cut-out on the paper plate with a soft contact shadow (catalogue.css).
   */
  mount?: "photo" | "cutout" | undefined;
  className?: string;
}

export function ImageTile({ href, title, meta, image, fallbackSrc, alt = "", aspect = "4:5", priority = false, as: Tag = "h3", variant = "card", cue, mount, className }: ImageTileProps) {
  const feature = variant === "feature";
  return (
    <article className={cn("sys-card", feature && "cat-feature", className)} data-variant={variant}>
      <Plate src={image} fallbackSrc={fallbackSrc} alt={alt} aspect={aspect} priority={priority} {...(mount ? { className: `cat-mount-${mount}` } : {})} />
      <div className="sys-card__body">
        <Tag className={cn("sys-card__title text-balance", feature ? "type-h3" : "type-card-title")}>
          <NextLink href={href} prefetch={false} className="sys-card__link">
            {title}
          </NextLink>
        </Tag>
        {meta ? <p className="sys-card__meta">{meta}</p> : null}
        {feature && cue ? (
          <p className="cat-feature__cue" aria-hidden="true">
            {cue} <span className="cat-feature__arrow">&rarr;</span>
          </p>
        ) : null}
      </div>
    </article>
  );
}
