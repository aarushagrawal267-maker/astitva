"use client";

import { TextLink } from "@/components/system/text-link";
import { useSyncExternalStore } from "react";
import type { Piece } from "@/content/types";
import { estimatedWeekOf } from "./format";

const noopSubscribe = () => () => undefined;

/** The delivery week depends on today, so it is computed on the client (keeps the page static). */
export function MakingLine({ piece }: { piece: Piece }) {
  const week = useSyncExternalStore(noopSubscribe, () => estimatedWeekOf(piece), () => null);
  const [a, b] = piece.leadWeeks;
  return (
    <div className="border-y border-[var(--color-line)] py-4">
      <p className="flex flex-wrap items-baseline gap-x-2 text-[length:var(--text-small)]">
        <span>Commissioned today</span>
        <span aria-hidden="true">→</span>
        <span className="sr-only">then</span>
        <span>Estimated delivery, week of <span className="inline-block min-w-[9ch]">{week ?? "…"}</span></span>
      </p>
      <p className="mt-1 text-[length:var(--text-caption)] text-[var(--color-text-muted)]">
        Made by hand over {a}–{b} weeks, then checked and shipped.
      </p>
      <p className="mt-2">
        <TextLink href="/house/model">How made to order works</TextLink>
      </p>
    </div>
  );
}
