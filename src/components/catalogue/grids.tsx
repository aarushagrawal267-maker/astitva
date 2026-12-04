import Link from "next/link";
import type { Craft, Maker, Piece } from "@/content/types";
import { Button } from "@/components/ui";
import { PieceCard } from "./piece-card";
import type { HangSet } from "./listing";

export type Lookups = { crafts: Map<string, Craft>; makers: Map<string, Maker> };

/** Compare mode (§5B.6): a uniform grid of 4, 3 or 2 columns. */
export function CompareGrid({ pieces, lookups }: { pieces: Piece[]; lookups: Lookups }) {
  return (
    <ul className="cat-compare" role="list">
      {pieces.map((p, i) => (
        <li key={p.slug}>
          <PieceCard piece={p} craft={lookups.crafts.get(p.craftSlug)} maker={lookups.makers.get(p.makerSlug)} priority={i < 4} />
        </li>
      ))}
    </ul>
  );
}

/** Hang mode (§5B.6): server-built rows A/B/C with maker interludes; DOM order is visual order. */
export function HangGrid({ sets, lookups }: { sets: HangSet[]; lookups: Lookups }) {
  return (
    <div className="cat-hang">
      {sets.map((set, si) => {
        const maker = set.makerSlug ? lookups.makers.get(set.makerSlug) : undefined;
        return (
          <div key={si} className="cat-hang-set">
            {set.rows.map((row, ri) => (
              <ul key={ri} role="list" className={`cat-row cat-row-${row.kind}`}>
                {row.pieces.map((p, pi) => (
                  <li key={p.slug} className={row.kind === "B" && pi === 0 ? "cat-row-feature" : undefined}>
                    <PieceCard
                      piece={p}
                      craft={lookups.crafts.get(p.craftSlug)}
                      maker={lookups.makers.get(p.makerSlug)}
                      variant={row.kind === "B" && pi === 0 ? "feature" : "standard"}
                      priority={si === 0 && ri === 0}
                    />
                  </li>
                ))}
              </ul>
            ))}
            {maker && maker.statement ? <MakerInterlude maker={maker} /> : null}
          </div>
        );
      })}
    </div>
  );
}

export function MakerInterlude({ maker }: { maker: Maker }) {
  return (
    <aside className="cat-interlude" aria-label={`In the maker's words: ${maker.label}`}>
      <div className="cat-interlude-portrait">
        {maker.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={maker.image} alt={`${maker.label} in the workshop, ${maker.district}`} loading="lazy" />
        ) : (
          <div className="cat-interlude-blank" aria-hidden="true" />
        )}
      </div>
      <figure className="cat-interlude-words">
        <blockquote>
          <p>{maker.statement}</p>
        </blockquote>
        <figcaption>
          {maker.label}, {maker.district}, {maker.state} · <Link href={`/artisans/${maker.slug}`}>Meet the maker</Link>
        </figcaption>
      </figure>
    </aside>
  );
}

/** Load more (§3.3.2): 24 at a time, capped at 96, a real link that works without JavaScript. */
export function LoadMore({ shown, total, href }: { shown: number; total: number; href: string | null }) {
  if (shown >= total) return null;
  return (
    <div className="cat-more">
      <p>Showing {shown} of {total}</p>
      {href ? (
        <Button asChild variant="secondary">
          <Link href={href} scroll={false}>Show more pieces</Link>
        </Button>
      ) : null}
    </div>
  );
}
