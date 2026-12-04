/**
 * ImageTile: the imaged card for everything that is not a piece (collections, crafts, journal
 * entries). Built like the PieceCard so a grid reads as one system: Plate → title (Card title) → one
 * line of meta (Small). One stretched link, no badges. Sits in a CardGrid.
 */
import NextLink from "next/link";
import { Plate, type PlateAspect } from "@/components/system/plate";
import { cn } from "@/lib/cn";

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
  className?: string;
}

export function ImageTile({ href, title, meta, image, fallbackSrc, alt = "", aspect = "4:5", priority = false, as: Tag = "h3", className }: ImageTileProps) {
  return (
    <article className={cn("sys-card", className)}>
      <Plate src={image} fallbackSrc={fallbackSrc} alt={alt} aspect={aspect} priority={priority} />
      <div className="sys-card__body">
        <Tag className="sys-card__title type-card-title text-balance">
          <NextLink href={href} prefetch={false} className="sys-card__link">
            {title}
          </NextLink>
        </Tag>
        {meta ? <p className="sys-card__meta">{meta}</p> : null}
      </div>
    </article>
  );
}
