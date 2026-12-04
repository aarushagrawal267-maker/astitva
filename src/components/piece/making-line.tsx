"use client";

import { useSyncExternalStore } from "react";
import { TextLink } from "@/components/system/text-link";
import { estimatedWeekOf } from "./format";
import "./piece.css";

const noopSubscribe = () => () => undefined;

/** The delivery week depends on today, so it is computed on the client (keeps the page static). */
export function useDeliveryWeek(leadWeeks: [number, number]): string | null {
  return useSyncExternalStore(
    noopSubscribe,
    () => estimatedWeekOf({ leadWeeks }),
    () => null,
  );
}

/**
 * The Making line before payment (§5B.7 item 7): end points only, "Commissioned today → Estimated
 * delivery, week of [date]", captioned with the making time.
 */
export function MakingLine({ leadWeeks }: { leadWeeks: [number, number] }) {
  const week = useDeliveryWeek(leadWeeks);
  const [a, b] = leadWeeks;
  return (
    <div className="pc-making">
      <p className="pc-making__line">
        <span>Commissioned today</span>
        <span className="pc-making__arrow" aria-hidden="true">
          →
        </span>
        <span className="sr-only">then</span>
        <span>
          Estimated delivery, week of <span className="pc-making__week">{week ?? "…"}</span>
        </span>
      </p>
      <p className="pc-making__caption type-caption">
        Made by hand over {a}–{b} weeks, then checked and shipped.
      </p>
      <TextLink href="/house/model">How made to order works</TextLink>
    </div>
  );
}
