/**
 * The shared piece card (§3.3.1, §3.3.2, §5B.6), used by Collections, Search, Craft, Artisan and Saved.
 * 4:5 image, no border/radius/shadow/zoom. One stretched link plus Save: two tab stops.
 */
import Link from "next/link";
import type { Craft, Maker, Piece } from "@/content/types";
import { DemoBadge } from "@/components/ui";
import { SealGlyph } from "@/components/heritage";
import { cn } from "@/lib/cn";
import "./catalogue.css";
import { Price } from "./price";
import { SaveButton } from "./save-button";
import { isInPrivateCollection, media3d } from "./listing";

export interface PieceCardProps {
  piece: Piece;
  craft?: Craft | null | undefined;
  maker?: Maker | null | undefined;
  /** feature: the Row B in-situ card; wide: full-width last card on mobile. */
  variant?: "standard" | "feature";
  priority?: boolean;
  className?: string;
}

function weeks([a, b]: [number, number]) {
  return a === b ? `${a} weeks` : `${a}–${b} weeks`;
}

export function pieceDetailLine(p: Piece): string {
  const h = `H ${p.dimensionsCm.h} cm`;
  if (p.edition.kind === "ONE_OF_A_KIND") return `One of a kind · ${h}`;
  if (p.edition.kind === "LIMITED" && p.edition.size) return `Edition of ${p.edition.size} · ${h}`;
  return `Made in ${weeks(p.leadWeeks)} · ${h}`;
}

export function PieceCard({ piece, craft, maker, variant = "standard", priority = false, className }: PieceCardProps) {
  const marker = media3d(piece);
  const second = piece.images.details[0];
  const isPrivate = isInPrivateCollection(piece);
  const label = [craft?.name, craft?.region].filter(Boolean).join(" · ");
  const titleId = `piece-${piece.slug}-title`;
  return (
    <article className={cn("cat-card", variant === "feature" && "cat-card-feature", className)} aria-labelledby={titleId} data-piece={piece.slug}>
      <div className="cat-card-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={piece.images.hero} alt={piece.title} loading={priority ? "eager" : "lazy"} decoding="async" className="cat-img-primary" />
        {second ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={second} alt="" aria-hidden="true" loading="lazy" decoding="async" className="cat-img-second" />
        ) : null}
        {piece.isDemo ? <DemoBadge placement="overlay" className="cat-card-demo" /> : null}
        <SaveButton slug={piece.slug} title={piece.title} />
      </div>
      <div className="cat-card-body">
        <p className="cat-label">
          <span>{label || " "}</span>
          {marker ? <span className="cat-marker">{marker}</span> : null}
        </p>
        <h3 className="cat-title" id={titleId}>
          <Link href={`/piece/${piece.slug}`} className="cat-stretch">
            {piece.title}
          </Link>
        </h3>
        {maker ? (
          <p className="cat-maker">
            by {maker.label} <SealGlyph className="cat-seal" />
          </p>
        ) : null}
        {isPrivate ? (
          <p className="cat-detail">In a private collection · Commission similar</p>
        ) : (
          <>
            <p className="cat-price-line"><Price value={piece.price} /></p>
            <p className="cat-detail">{pieceDetailLine(piece)}</p>
          </>
        )}
      </div>
    </article>
  );
}
