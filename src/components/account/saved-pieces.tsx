"use client";

import { useSavedSlugs, writeSavedSlugs } from "@/components/catalogue/saved-store";
import { CardGrid } from "@/components/system/card-grid";
import { PieceCard } from "@/components/system/piece-card";
import { TextLink } from "@/components/system/text-link";
import { getPiece } from "@/content";
import type { Piece } from "@/content/types";

/** Pieces always come from the content layer; slugs it does not know are not shown. */
function resolve(slugs: readonly string[]): Piece[] {
  return slugs.flatMap((slug) => {
    const piece = getPiece(slug);
    return piece ? [piece] : [];
  });
}

/** Saved pieces live in this browser (localStorage) in the preview. One PieceCard each, no per-item labels. */
export function SavedPieces() {
  const slugs = useSavedSlugs();
  const pieces = slugs === null ? null : resolve(slugs);

  function remove(slug: string) {
    writeSavedSlugs((pieces ?? []).filter((p) => p.slug !== slug).map((p) => p.slug));
  }

  if (pieces === null) return <p className="type-body text-text-muted">Reading what you kept…</p>;
  if (pieces.length === 0) {
    return (
      <div className="grid justify-items-start gap-4 border-t border-line pt-8" data-testid="saved-empty">
        <h2 className="type-h3 text-text">Nothing kept yet</h2>
        <p className="max-w-[52ch] type-body">
          Save a piece from its page and it waits here for you, in this browser.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-8 gap-y-3">
          <TextLink href="/collections">Browse the collection</TextLink>
          <TextLink href="/viewing-room">Enter the 3D Viewing Room</TextLink>
        </div>
      </div>
    );
  }
  return (
    <div data-testid="saved-list">
      <CardGrid kind="pieces" max={3} aria-label="Saved pieces">
        {pieces.map((p) => (
          <div key={p.slug} className="grid gap-3">
            <PieceCard piece={p} saveable={false} headingLevel={2} />
            <button
              type="button"
              className="justify-self-start type-small text-text-muted underline decoration-line-strong underline-offset-4 hover:text-text"
              onClick={() => remove(p.slug)}
            >
              Remove from Saved
              <span className="sr-only">: {p.title}</span>
            </button>
          </div>
        ))}
      </CardGrid>
    </div>
  );
}
