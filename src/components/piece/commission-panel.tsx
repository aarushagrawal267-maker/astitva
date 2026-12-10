"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toggleSaved, useSavedSlugs } from "@/components/catalogue/saved-store";
import { addToBag, setBagOpen } from "@/components/commerce/bag-store";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { useDeliveryWeek } from "./making-line";
import "./piece.css";

export interface CommissionPanelProps {
  slug: string;
  title: string;
  makerLabel: string;
  priceLabel: string;
  leadWeeks: [number, number];
  /** "offer": commission; "enquire": no maker accepting; "record": commissioned or sold out (no button, no bar). */
  state: "offer" | "enquire" | "record";
}

/**
 * The one primary action of the piece page and the purchase bar (§5B.7). In flow: "Commission this
 * piece" (56 px), then Save · Ask the house · Commission a variation. The bar appears while the
 * in-flow button and the footer are both out of view: on phones it sits at the bottom (price, delivery
 * week, Commission), so it is the only price and action on the first screen; on desktop it sits under
 * the header once the purchase column has scrolled away.
 */
export function CommissionPanel({ slug, title, makerLabel, priceLabel, leadWeeks, state }: CommissionPanelProps) {
  const [added, setAdded] = useState(false);
  const [showBar, setShowBar] = useState(false);
  const buttonRef = useRef<HTMLDivElement>(null);
  const saved = useSavedSlugs()?.includes(slug) ?? false;
  const week = useDeliveryWeek(leadWeeks);

  useEffect(() => {
    if (state === "record") return;
    const target = buttonRef.current;
    const footer = document.querySelector("footer");
    if (!target) return;
    const seen = new Map<Element, boolean>();
    // Desktop: the purchase column is in view on arrival, so the bar waits until it has scrolled away.
    const desktop = window.matchMedia("(min-width: 64rem)");
    const update = () => {
      const buttonVisible = seen.get(target) ?? true;
      const footerVisible = footer ? (seen.get(footer) ?? false) : false;
      const passed = target.getBoundingClientRect().bottom < 0;
      setShowBar(!buttonVisible && !footerVisible && (passed || !desktop.matches));
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting);
      update();
    });
    io.observe(target);
    if (footer) io.observe(footer);
    desktop.addEventListener("change", update);
    return () => {
      io.disconnect();
      desktop.removeEventListener("change", update);
    };
  }, [state]);

  const router = useRouter();
  /** "Place order": puts the piece in the bag and goes straight to checkout (the bag drawer stays shut). */
  const commission = () => {
    addToBag(slug);
    setBagOpen(false);
    setAdded(true);
    router.push("/checkout");
  };
  const addOnly = () => {
    addToBag(slug);
    setAdded(true);
  };

  if (state === "record") return null;

  const enquireHref = `/bespoke?piece=${encodeURIComponent(slug)}`;

  return (
    <>
      <div ref={buttonRef} className="pc-commission">
        {state === "offer" ? (
          <Button block size="tall" onClick={commission}>
            Place order
          </Button>
        ) : (
          <Button asChild variant="secondary" block size="tall">
            <Link href={enquireHref} prefetch={false}>
              Enquire — not taking orders now
            </Link>
          </Button>
        )}
        <p role="status" aria-live="polite" className="pc-commission__status">
          {added ? (
            <>
              Added to your bag.{" "}
              <TextLink href="/bag" plain>
                Review your bag
              </TextLink>
            </>
          ) : null}
        </p>
        <div className="pc-actions">
          <button type="button" className="pc-action" aria-pressed={saved} onClick={() => toggleSaved(slug)}>
            <svg viewBox="0 0 20 20" width={16} height={16} aria-hidden="true">
              <path d="M5 2.5h10v15l-5-3.6-5 3.6z" fill={saved ? "var(--accent)" : "none"} stroke="currentColor" strokeWidth="1.25" />
            </svg>
            {saved ? "Saved" : "Save"}
          </button>
          <TextLink href={`/contact?piece=${encodeURIComponent(slug)}`} plain>
            Ask the house
          </TextLink>
          {state === "offer" ? (
            <button type="button" className="pc-action" onClick={addOnly}>
              Add to bag
            </button>
          ) : null}
        </div>
      </div>

      <div className="pc-bar" data-on={showBar} aria-hidden={!showBar} inert={!showBar}>
        <div className="sys-page pc-bar__inner">
          <div className="pc-bar__text">
            <p className="pc-bar__title type-card-title">
              {title}
              <span className="type-small text-[var(--text-muted)]"> · {makerLabel}</span>
            </p>
            {state === "offer" ? <p className="pc-bar__price">{priceLabel}</p> : null}
            <p className="pc-bar__meta">Made for you · Estimated delivery, week of {week ?? "…"}</p>
          </div>
          <div className="pc-bar__action">
            {state === "offer" ? <p className="pc-bar__price">{priceLabel}</p> : null}
            {state === "offer" ? (
              <Button onClick={commission}>Place order</Button>
            ) : (
              <Button asChild variant="secondary">
                <Link href={enquireHref} prefetch={false}>
                  Enquire
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
