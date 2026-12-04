"use client";
/**
 * Bag trigger: opens the single bag drawer through the bag store. Desktop reads "Bag (n)" as words;
 * mobile shows the bag glyph and the count. The count is a tabular numeral, never a bubble.
 */
import { setBagOpen, useBag } from "@/components/commerce";
import { BagGlyph } from "./shell-icons";

export function BagTrigger() {
  const { count } = useBag();
  return (
    <button
      type="button"
      className="hdr-util"
      aria-haspopup="dialog"
      aria-label={`Bag, ${count} ${count === 1 ? "piece" : "pieces"}`}
      data-bag-trigger=""
      onClick={() => setBagOpen(true)}
    >
      <span className="hdr-util__icon" aria-hidden="true">
        <BagGlyph />
        <span className="hdr-util__count">{count}</span>
      </span>
      <span className="hdr-util__word" aria-hidden="true">
        Bag <span className="hdr-util__count">({count})</span>
      </span>
    </button>
  );
}
