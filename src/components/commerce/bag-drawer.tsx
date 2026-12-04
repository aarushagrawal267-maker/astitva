"use client";

import NextLink from "next/link";
import { useEffect, useEffectEvent, useRef } from "react";
import { setBagOpen, useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { formatInr } from "./format";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";

/**
 * Bag drawer (§4.6): slides from the right with a CSS transition; Escape closes and focus returns to
 * whatever opened it. One instance per page (mounted by the site header, outside the transformed
 * <header>), driven by the bag store: the header triggers and "Add to bag" open it with setBagOpen.
 * The fixed, clipped frame keeps the off-screen panel from widening the page.
 */
export function BagDrawer() {
  const bag = useBag();
  const isOpen = bag.open;
  const close = () => setBagOpen(false);
  const panel = useRef<HTMLDivElement>(null);

  const onEscape = useEffectEvent(() => close());

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  return (
    <div aria-hidden={!isOpen} className={`fixed inset-0 z-[56] overflow-hidden ${isOpen ? "" : "pointer-events-none"}`}>
      {/* Pointer-only scrim: keyboard users close with Escape or the Close button. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={`absolute inset-0 cursor-default bg-black/40 transition-opacity duration-200 motion-reduce:transition-none ${isOpen ? "opacity-100" : "opacity-0"}`}
        onClick={() => close()}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        tabIndex={-1}
        inert={!isOpen}
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-paper p-6 shadow-xl transition-transform duration-300 motion-reduce:transition-none ${isOpen ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
          <h2 className="type-h3 text-ink">Your bag</h2>
          <Button variant="secondary" onClick={() => close()}>
            Close
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {bag.lines.length ? <BagLines lines={bag.lines} /> : <p className="type-body py-8 text-text-muted">Your bag is empty.</p>}
        </div>
        {bag.lines.length > 0 && (
          <div className="grid gap-4 border-t border-line pt-4">
            <p className="flex justify-between type-body">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatInr(bag.subtotalMinor)}</span>
            </p>
            <Button asChild variant="primary" block>
              <NextLink href="/checkout" prefetch={false} onClick={close}>
                Continue to checkout
              </NextLink>
            </Button>
            <TextLink href="/bag" onClick={close} className="justify-self-center">
              View bag
            </TextLink>
          </div>
        )}
      </div>
    </div>
  );
}
