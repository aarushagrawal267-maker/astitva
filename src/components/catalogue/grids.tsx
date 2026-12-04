import Link from "next/link";
import type { Craft, Maker, Piece } from "@/content/types";
import { Button } from "@/components/ui/button";
import { CardGrid } from "@/components/system/card-grid";
import { Plate } from "@/components/system/plate";
import { TextLink } from "@/components/system/text-link";
import { PieceCard } from "./piece-card";
import type { HangSet } from "./listing";

export type Lookups = { crafts: Map<string, Craft>; makers: Map<string, Maker> };

/** Compare mode (§5B.6): the one piece grid (CardGrid + PieceCard). */
export function CompareGrid({ pieces, lookups }: { pieces: Piece[]; lookups: Lookups }) {
  return (
    <CardGrid kind="pieces" aria-label="Pieces">
      {pieces.map((p, i) => (
        <PieceCard key={p.slug} piece={p} craft={lookups.crafts.get(p.craftSlug)} priority={i < 4} />
      ))}
    </CardGrid>
  );
}

/**
 * Hang mode (§5B.6): the pieces of a curated collection in sets, each followed by its maker's words.
 * The interlude needs the maker's own portrait: without one its plate would repeat a piece already
 * hanging above, so the set closes on the grid alone.
 */
export function HangGrid({ sets, lookups }: { sets: HangSet[]; lookups: Lookups }) {
  return (
    <div className="cat-hang">
      {sets.map((set, si) => {
        const maker = set.makerSlug ? lookups.makers.get(set.makerSlug) : undefined;
        const pieces = set.rows.flatMap((row) => row.pieces);
        return (
          <div key={si} className="cat-hang-set">
            <CardGrid kind="pieces" aria-label={si === 0 ? "Pieces" : `Pieces, set ${si + 1}`}>
              {pieces.map((p, pi) => (
                <PieceCard key={p.slug} piece={p} craft={lookups.crafts.get(p.craftSlug)} priority={si === 0 && pi < 4} />
              ))}
            </CardGrid>
            {maker?.statement && maker.image ? <MakerInterlude maker={maker} fallbackSrc={lookups.crafts.get(maker.craftSlug)?.image} /> : null}
          </div>
        );
      })}
    </div>
  );
}

/** "Name, District, State" without repeating what the name already says. */
function place(maker: Maker): string {
  const parts: string[] = [maker.label];
  for (const p of [maker.district, maker.state]) {
    if (p && !parts.some((x) => x.includes(p))) parts.push(p);
  }
  return parts.join(", ");
}

/** The maker's words between two sets. The plate falls back to the craft's render (never empty). */
export function MakerInterlude({ maker, fallbackSrc }: { maker: Maker; fallbackSrc?: string | undefined }) {
  const alt = maker.image ? `${maker.label} in the workshop, ${maker.district}` : `The craft of ${maker.label}`;
  return (
    <aside className="cat-interlude" aria-label={`In the maker's words: ${maker.label}`}>
      <div className="cat-interlude-portrait">
        <Plate src={maker.image} fallbackSrc={fallbackSrc} alt={alt} aspect="4:5" demo={maker.isDemo} />
      </div>
      <div className="cat-interlude-words">
        <figure className="m-0">
          <blockquote>
            <p>{maker.statement}</p>
          </blockquote>
          <figcaption>{place(maker)}</figcaption>
        </figure>
        <TextLink href={`/artisans/${maker.slug}`} className="mt-4">
          Meet the maker
        </TextLink>
      </div>
    </aside>
  );
}

/** Load more (§3.3.2): 24 at a time, capped at 96, a real link that works without JavaScript. */
export function LoadMore({ shown, total, href }: { shown: number; total: number; href: string | null }) {
  if (shown >= total) return null;
  return (
    <div className="cat-loadmore">
      <p>Showing {shown} of {total}</p>
      {href ? (
        <Button asChild variant="secondary">
          <Link href={href} scroll={false}>Show more pieces</Link>
        </Button>
      ) : null}
    </div>
  );
}
