"use client";

import { useEffect, useState } from "react";
import { Link } from "@/components/ui/link";
import { DemoBadge } from "@/components/ui/demo-badge";
import { getPiece } from "@/content";
import { SAVED_STORAGE_KEY } from "./demo-data";

interface SavedPiece {
  slug: string;
  title?: string;
}

function readSaved(): SavedPiece[] {
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): SavedPiece | null =>
        typeof item === "string"
          ? { slug: item }
          : item && typeof item === "object" && typeof (item as SavedPiece).slug === "string"
            ? { slug: (item as SavedPiece).slug, ...(typeof (item as SavedPiece).title === "string" ? { title: (item as SavedPiece).title } : {}) }
            : null,
      )
      .filter((p): p is SavedPiece => p !== null)
      // Titles always come from the content layer; slugs it does not know are not shown.
      .flatMap((p) => {
        const piece = getPiece(p.slug);
        return piece ? [{ slug: piece.slug, title: piece.title }] : [];
      });
  } catch {
    return [];
  }
}

/** Saved pieces live in this browser (localStorage) in the preview. */
export function SavedPieces() {
  const [pieces, setPieces] = useState<SavedPiece[] | null>(null);
  useEffect(() => setPieces(readSaved()), []);

  function remove(slug: string) {
    const next = (pieces ?? []).filter((p) => p.slug !== slug);
    setPieces(next);
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next.map((p) => p.slug)));
    } catch {
      /* storage unavailable: the list still updates on screen */
    }
  }

  if (pieces === null) return <p className="type-body text-text-muted">Reading what you kept…</p>;
  if (pieces.length === 0) {
    return (
      <div className="grid gap-4 border-t border-line pt-8" data-testid="saved-empty">
        <p className="max-w-[52ch] type-body">
          Nothing kept yet. Save a piece from its page and it waits here, in this browser.
        </p>
        <Link href="/viewing-room" variant="standalone">
          Enter the Viewing Room
        </Link>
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
              {p.title ?? p.slug}
            </Link>{" "}
            <DemoBadge />
          </p>
          <button type="button" className="btn btn-text justify-self-start" onClick={() => remove(p.slug)}>
            Remove from Saved
          </button>
        </li>
      ))}
    </ul>
  );
}
