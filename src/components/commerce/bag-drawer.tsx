"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { setBagOpen, useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { formatInr } from "./format";

/** Bag drawer (§4.6): slides from the right with a CSS transition; Escape closes. */
export function BagDrawer() {
  const bag = useBag();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!bag.open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBagOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bag.open]);

  return (
    <div aria-hidden={!bag.open} className={bag.open ? "" : "pointer-events-none"}>
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 motion-reduce:transition-none ${bag.open ? "opacity-100" : "opacity-0"}`}
        onClick={() => setBagOpen(false)}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        tabIndex={-1}
        inert={!bag.open}
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-[var(--color-surface,#faf7f0)] p-6 shadow-xl transition-transform duration-300 motion-reduce:transition-none ${bag.open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl">Your bag</h2>
          <button type="button" onClick={() => setBagOpen(false)} className="underline">Close</button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {bag.lines.length ? <BagLines lines={bag.lines} /> : <p className="py-8">Your bag is empty.</p>}
        </div>
        {bag.lines.length > 0 && (
          <div className="space-y-3 border-t pt-4">
            <p className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatInr(bag.subtotalMinor)}</span></p>
            <Link href="/checkout" onClick={() => setBagOpen(false)} className="block bg-black px-4 py-3 text-center text-white">Continue to checkout</Link>
            <Link href="/bag" onClick={() => setBagOpen(false)} className="block text-center underline">View bag</Link>
          </div>
        )}
      </div>
    </div>
  );
}
