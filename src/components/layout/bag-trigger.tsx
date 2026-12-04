"use client";
/**
 * Bag trigger (§4.6): opens the bag drawer from the commerce area. Count is a tabular numeral, no bubble.
 */
import { useState, type ComponentType } from "react";
import { BagDrawer, useBag } from "@/components/commerce";
import { BagGlyph } from "./shell-icons";

type BagLike = { count?: number; items?: { quantity?: number }[] };
const Drawer = BagDrawer as unknown as ComponentType<{ open: boolean; onOpenChange: (open: boolean) => void }>;

export function BagTrigger({ compact = false }: { compact?: boolean }) {
  const bag = useBag() as unknown as BagLike;
  const count = bag.count ?? bag.items?.reduce((n, i) => n + (i.quantity ?? 1), 0) ?? 0;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="hdr-control"
        aria-haspopup="dialog"
        aria-label={`Bag, ${count} ${count === 1 ? "piece" : "pieces"}`}
        data-bag-trigger=""
        onClick={() => setOpen(true)}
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
      <Drawer open={open} onOpenChange={setOpen} />
    </>
  );
}
