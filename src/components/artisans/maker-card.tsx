import NextLink from "next/link";
import { benchPieces, makerName, makerPlace } from "./maker-display";
import { MakerPlate } from "./maker-plate";

export interface MakerCardData {
  slug: string;
  label: string;
  craftName: string;
  district: string;
  state: string;
  since: string;
  image: string | null;
  /** The craft's render, shown when there is neither a portrait nor a piece from the bench. */
  craftImage?: string | null | undefined;
  isDemo: boolean;
  /** One of the house's own workshops: shown as such, not as an independently verified maker. */
  isHouseWorkshop?: boolean | undefined;
}

/**
 * One maker in a grid (§3.7), built like the PieceCard: Plate 4:5 → name (Card title) → place (Small)
 * → "Verified · n pieces" (Small; "Demonstration" for a demonstration record). The plate is the portrait, or else a whole piece from the bench.
 * One stretched link; no badges or pills.
 */
export function MakerCard({ maker, priority = false }: { maker: MakerCardData; priority?: boolean }) {
  const titleId = `maker-${maker.slug}-title`;
  const { name, namesCraft } = makerName(maker, maker.craftName);
  const place = makerPlace(maker.district, maker.state);
  const meta = [namesCraft ? "" : maker.craftName, place].filter(Boolean).join(" · ");
  const pieces = benchPieces(maker.slug);
  const lead = pieces[0];
  return (
    <article className="sys-card" aria-labelledby={titleId} data-testid="maker-card">
      <MakerPlate
        image={maker.image}
        work={lead ? { src: lead.images.hero, title: lead.title } : null}
        fallbackSrc={maker.craftImage}
        label={name}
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
            {name}
          </NextLink>
        </h3>
        {meta ? <p className="sys-card__meta">{meta}</p> : null}
        <p className="sys-card__meta">
          {maker.isHouseWorkshop ? "The house's own workshop" : maker.isDemo ? "Demonstration" : "Verified"}{pieces.length ? ` · ${pieces.length === 1 ? "1 piece" : `${pieces.length} pieces`}` : ""}
        </p>
      </div>
    </article>
  );
}
