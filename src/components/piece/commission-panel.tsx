"use client";

import { useEffect, useRef, useState } from "react";
import { addToBag } from "@/components/commerce/bag-store";
import Link from "next/link";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";

export interface CommissionPanelProps {
  slug: string;
  title: string;
  makerLabel: string;
  priceLabel: string;
  /** "offer": commission; "enquire": no maker accepting; "record": commissioned or sold out (no button, no sticky bar). */
  state: "offer" | "enquire" | "record";
}

export function CommissionPanel({ slug, title, makerLabel, priceLabel, state }: CommissionPanelProps) {
  const [added, setAdded] = useState(false);
  const [showSticky, setShowSticky] = useState(false);
  const buttonRef = useRef<HTMLDivElement>(null);

  // Sticky bar: shown while the in-flow button and the footer are both out of view (§3.4.2).
  useEffect(() => {
    if (state === "record") return;
    const target = buttonRef.current;
    const footer = document.querySelector("footer");
    if (!target) return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting);
      const buttonVisible = seen.get(target) ?? true;
      const footerVisible = footer ? seen.get(footer) ?? false : false;
      const buttonAbove = target.getBoundingClientRect().bottom < 0;
      setShowSticky(!buttonVisible && !footerVisible && buttonAbove);
    });
    io.observe(target);
    if (footer) io.observe(footer);
    return () => io.disconnect();
  }, [state]);

  const commission = () => {
    addToBag(slug);
    setAdded(true);
  };

  if (state === "record") return null;

  const action =
    state === "offer" ? (
      <Button block onClick={commission}>Commission this piece</Button>
    ) : (
      <Button asChild variant="secondary" block>
        <Link href={`/bespoke?piece=${encodeURIComponent(slug)}`} prefetch={false}>Enquire — not accepting commissions now</Link>
      </Button>
    );

  return (
    <>
      <div ref={buttonRef} className="flex flex-col gap-3">
        {action}
        <p role="status" aria-live="polite" className="min-h-6 text-[length:var(--text-small)]">
          {added && (
            <>Added to your bag. <TextLink href="/bag">Review your bag</TextLink></>
          )}
        </p>
        <TextLink href={`/bespoke?piece=${encodeURIComponent(slug)}`} className="self-start">Commission a variation</TextLink>
      </div>

      <div
        aria-hidden={!showSticky}
        inert={!showSticky}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-line)] bg-[var(--color-surface-raised)] pb-[env(safe-area-inset-bottom)] transition-transform duration-[var(--dur-ui)] motion-reduce:transition-none lg:bottom-auto lg:top-[var(--header-height,64px)] lg:border-b lg:border-t-0 data-[on=false]:translate-y-full lg:data-[on=false]:-translate-y-[200%]"
        data-on={showSticky}
      >
        <div className="sys-page flex h-[76px] items-center justify-between gap-4 lg:h-14">
          <p className="min-w-0 truncate text-[length:var(--text-small)]">
            <span className="font-[family-name:var(--font-serif)]">{title}</span>
            <span className="hidden text-[var(--color-text-muted)] lg:inline"> · {makerLabel}</span>
            <span className="block lg:inline"> {state === "offer" ? `· ${priceLabel}` : ""}</span>
          </p>
          {state === "offer" ? (
            <Button className="shrink-0" onClick={commission}>Commission</Button>
          ) : (
            <Button asChild variant="secondary" className="shrink-0">
              <Link href={`/bespoke?piece=${encodeURIComponent(slug)}`} prefetch={false}>Enquire</Link>
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
