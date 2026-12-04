"use client";

import { useSavedSlugs, writeSavedSlugs } from "@/components/catalogue/saved-store";
import { CardGrid } from "@/components/system/card-grid";
import { PieceCard } from "@/components/system/piece-card";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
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
      <div className="grid gap-4 border-t border-line pt-8" data-testid="saved-empty">
        <p className="max-w-[52ch] type-body">
          Nothing kept yet. Save a piece from its page and it waits here, in this browser.
        </p>
        <TextLink href="/viewing-room" className="justify-self-start">
          Enter the Viewing Room
        </TextLink>
      </div>
    );
  }
  return (
    <div data-testid="saved-list">
      <CardGrid kind="pieces" max={3} aria-label="Saved pieces">
        {pieces.map((p) => (
          <div key={p.slug} className="grid gap-4">
            <PieceCard piece={p} saveable={false} />
            <Button variant="secondary" className="justify-self-start" onClick={() => remove(p.slug)}>
              Remove from Saved
            </Button>
          </div>
        ))}
      </CardGrid>
    </div>
  );
}
