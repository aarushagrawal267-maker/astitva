"use client";

import NextLink from "next/link";
import { useEffect, useEffectEvent, useRef } from "react";
import { setBagOpen, useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { formatInr } from "./format";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { CloseIcon } from "@/components/ui/icons";
import "./commerce.css";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Tabbable controls inside `root`, in DOM order, skipping anything hidden or inert. */
function tabbables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.tabIndex >= 0 && !el.closest("[inert], [hidden]") && el.getClientRects().length > 0,
  );
}

/**
 * Makes everything outside `keep` inert (no focus, no pointer, out of the accessibility tree): every
 * sibling of `keep` and of each of its ancestors up to <body>. Returns the undo, which only clears the
 * elements it changed, so anything that was already inert stays inert.
 */
function inertOutside(keep: HTMLElement): () => void {
  const changed: HTMLElement[] = [];
  for (let node: HTMLElement = keep; node !== document.body && node.parentElement; node = node.parentElement) {
    for (const sibling of Array.from(node.parentElement.children)) {
      if (sibling === node || !(sibling instanceof HTMLElement) || sibling.inert) continue;
      sibling.inert = true;
      changed.push(sibling);
    }
  }
  return () => changed.forEach((el) => (el.inert = false));
}

/** Keeps Tab inside `panel`: wraps from the last control to the first and back. */
function trapTab(e: KeyboardEvent, panel: HTMLElement) {
  const items = tabbables(panel);
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) {
    e.preventDefault();
    return;
  }
  const active = document.activeElement;
  if (e.shiftKey && (active === first || active === panel || !panel.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}

/**
 * Bag drawer (§4.6): slides from the right with a CSS transition. It is a true modal (WCAG 2.4.3,
 * 1.3.1): while open, the rest of the page is inert, Tab and Shift+Tab wrap inside the panel, Escape or
 * Close shuts it and focus returns to whatever opened it. One instance per page (mounted by the site
 * header, outside the transformed <header>), driven by the bag store: the header triggers and "Add to
 * bag" open it with setBagOpen. Opening it because a piece was just added says "Added to your bag."
 * through a polite status of its own, outside the inert page (the piece page's own status sits in the
 * part of the page that goes inert). The fixed, clipped frame keeps the off-screen panel from widening
 * the page.
 */
export function BagDrawer() {
  const bag = useBag();
  const isOpen = bag.open;
  const close = () => setBagOpen(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  /** The count and open state at the last render (null before the first one). */
  const seen = useRef<{ count: number; open: boolean } | null>(null);

  const onEscape = useEffectEvent(() => close());

  useEffect(() => {
    if (!isOpen || !root.current) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const restore = inertOutside(root.current);
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape();
      else if (e.key === "Tab" && panel.current) trapTab(e, panel.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // Lift inert first: an inert opener cannot take focus back.
      restore();
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  // "Added to your bag." when the drawer opens because the bag grew (addToBag opens it in the same
  // update), not when a quantity changes inside the open drawer; cleared on close so the next add is
  // announced again. Written straight to the live region: it is speech, not rendered state.
  useEffect(() => {
    const before = seen.current;
    seen.current = { count: bag.count, open: isOpen };
    if (!status.current) return;
    if (!isOpen) status.current.textContent = "";
    else if (before && !before.open && bag.count > before.count) status.current.textContent = "Added to your bag.";
  }, [isOpen, bag.count]);

  return (
    <div ref={root} data-bag-drawer="">
      <p ref={status} role="status" aria-live="polite" className="sr-only" />
      <div aria-hidden={!isOpen} className={`fixed inset-0 z-[56] overflow-hidden ${isOpen ? "" : "pointer-events-none"}`}>
        {/* Pointer-only scrim: keyboard users close with Escape or the Close button. */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className={`absolute inset-0 cursor-default bg-surface-band-strong/75 transition-opacity duration-200 motion-reduce:transition-none ${isOpen ? "opacity-100" : "opacity-0"}`}
          onClick={() => close()}
        />
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label="Your bag"
          tabIndex={-1}
          inert={!isOpen}
          className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-surface-raised p-6 shadow-xl transition-transform duration-300 motion-reduce:transition-none ${isOpen ? "translate-x-0" : "translate-x-full"}`}
        >
          <div className="flex items-center justify-between gap-4 pb-5">
            <h2 className="type-h3 m-0 text-text">
              Your bag{bag.count ? <span className="type-small ms-3 align-middle text-text-muted tabular-nums">{bag.count} {bag.count === 1 ? "piece" : "pieces"}</span> : null}
            </h2>
            <button type="button" className="btn btn-text gap-2 no-underline" onClick={() => close()}>
              <CloseIcon aria-hidden="true" />
              Close
            </button>
          </div>
          <div className="-mx-6 flex-1 overflow-y-auto px-6">
            {bag.lines.length ? (
              <BagLines lines={bag.lines} variant="drawer" />
            ) : (
              <div className="grid gap-4 border-t border-line py-10">
                <p className="type-body m-0 text-text-muted">Your bag is empty. Each piece is made by a named maker; take your time.</p>
                <TextLink href="/collections/all" onClick={close}>
                  Browse all pieces
                </TextLink>
              </div>
            )}
          </div>
          {bag.lines.length > 0 && (
            <div className="grid gap-4 border-t border-line-strong pt-5">
              <p className="m-0 flex items-baseline justify-between type-body text-text">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatInr(bag.subtotalMinor)}</span>
              </p>
              <p className="type-small m-0 -mt-2 text-text-muted">Insured delivery within India is complimentary. Prices include GST.</p>
              <Button asChild variant="primary" size="tall" block>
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
    </div>
  );
}
