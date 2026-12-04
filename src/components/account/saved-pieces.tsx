"use client";

import { Link } from "@/components/ui/link";
import { DemoBadge } from "@/components/ui/demo-badge";
import { useSavedSlugs, writeSavedSlugs } from "@/components/catalogue/saved-store";
import { getPiece } from "@/content";
import { TextLink } from "@/components/system/text-link";

interface SavedPiece {
  slug: string;
  title: string;
}

/** Titles always come from the content layer; slugs it does not know are not shown. */
function resolve(slugs: readonly string[]): SavedPiece[] {
  return slugs.flatMap((slug) => {
    const piece = getPiece(slug);
    return piece ? [{ slug: piece.slug, title: piece.title }] : [];
  });
}

/** Saved pieces live in this browser (localStorage) in the preview. */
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
        <TextLink href="/viewing-room">
          Enter the Viewing Room
        </TextLink>
      </div>
    );
  }
  return (
    <ul className="grid gap-px border-t border-line sm:grid-cols-2" data-testid="saved-list">
      {pieces.map((p) => (
        <li key={p.slug} className="grid gap-3 border-b border-line py-6 sm:pr-8">
          <div aria-hidden="true" className="aspect-[4/5] w-full bg-sandstone-tint" />
          <p className="type-card-title text-ink">
            <Link href={`/piece/${p.slug}`} variant="plain">
              {p.title}
            </Link>{" "}
            <DemoBadge />
          </p>
          <button type="button" className="btn btn-secondary justify-self-start" onClick={() => remove(p.slug)}>
            Remove from Saved
          </button>
        </li>
      ))}
    </ul>
  );
}
