"use client";
/**
 * Bag trigger (§4.6): opens the single bag drawer through the bag store. Count is a tabular numeral, no bubble.
 */
import { setBagOpen, useBag } from "@/components/commerce";
import { BagGlyph } from "./shell-icons";

export function BagTrigger({ compact = false }: { compact?: boolean }) {
  const { count } = useBag();
  return (
    <button
      type="button"
      className="hdr-control"
      aria-haspopup="dialog"
      aria-label={`Bag, ${count} ${count === 1 ? "piece" : "pieces"}`}
      data-bag-trigger=""
      onClick={() => setBagOpen(true)}
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <BagGlyph />
        {compact ? <span className="hdr-control__count">{count}</span> : null}
      </span>
      {compact ? null : (
        <span className="hdr-desktop" aria-hidden="true">
          Bag<span className="hdr-control__count">&nbsp;({count})</span>
        </span>
      )}
    </button>
  );
}
