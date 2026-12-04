import NextLink from "next/link";
import { MakerPlate } from "./maker-plate";

export interface MakerCardData {
  slug: string;
  label: string;
  craftName: string;
  district: string;
  state: string;
  since: string;
  image: string | null;
  /** The craft's render, shown when no portrait is published. */
  craftImage?: string | null | undefined;
  isDemo: boolean;
}

/**
 * One maker in a grid (§3.7), built like the PieceCard: Plate 4:5 → name (Card title) → craft · place
 * (Small) → "Verified" (Small). One stretched link; no badges or pills.
 */
export function MakerCard({ maker, priority = false }: { maker: MakerCardData; priority?: boolean }) {
  const titleId = `maker-${maker.slug}-title`;
  return (
    <article className="sys-card" aria-labelledby={titleId} data-testid="maker-card">
      <MakerPlate
        image={maker.image}
        fallbackSrc={maker.craftImage}
        label={maker.label}
        craftName={maker.craftName}
        district={maker.district}
        state={maker.state}
        since={maker.since}
        isDemo={maker.isDemo}
        priority={priority}
      />
      <div className="sys-card__body">
        <h3 className="sys-card__title type-card-title text-balance" id={titleId}>
          <NextLink href={`/artisans/${maker.slug}`} prefetch={false} className="sys-card__link">
            {maker.label}
          </NextLink>
        </h3>
        <p className="sys-card__meta">
          {maker.craftName} · {maker.district}, {maker.state}
        </p>
        <p className="sys-card__meta">Verified</p>
      </div>
    </article>
  );
}
