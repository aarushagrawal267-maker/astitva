"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef } from "react";
import { setBagOpen, useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { formatInr } from "./format";

/** Bag drawer (§4.6): slides from the right with a CSS transition; Escape closes. */
export function BagDrawer(props: { open?: boolean; onOpenChange?: (open: boolean) => void } = {}) {
  const bag = useBag();
  const isOpen = props.open || bag.open;
  const close = () => { props.onOpenChange?.(false); if (bag.open) setBagOpen(false); };
  const panel = useRef<HTMLDivElement>(null);

  const onEscape = useEffectEvent(() => close());

  useEffect(() => {
    if (!isOpen) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  return (
    <div aria-hidden={!isOpen} className={isOpen ? "" : "pointer-events-none"}>
      {/* Pointer-only scrim: keyboard users close with Escape or the Close button. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={`fixed inset-0 z-40 cursor-default bg-black/40 transition-opacity duration-200 motion-reduce:transition-none ${isOpen ? "opacity-100" : "opacity-0"}`}
        onClick={() => close()}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        tabIndex={-1}
        inert={!isOpen}
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-[var(--color-surface,#faf7f0)] p-6 shadow-xl transition-transform duration-300 motion-reduce:transition-none ${isOpen ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl">Your bag</h2>
          <button type="button" onClick={() => close()} className="underline">Close</button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {bag.lines.length ? <BagLines lines={bag.lines} /> : <p className="py-8">Your bag is empty.</p>}
        </div>
        {bag.lines.length > 0 && (
          <div className="space-y-3 border-t pt-4">
            <p className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatInr(bag.subtotalMinor)}</span></p>
            <Link href="/checkout" onClick={close} className="block bg-black px-4 py-3 text-center text-white">Continue to checkout</Link>
            <Link href="/bag" onClick={close} className="block text-center underline">View bag</Link>
          </div>
        )}
      </div>
    </div>
  );
}
