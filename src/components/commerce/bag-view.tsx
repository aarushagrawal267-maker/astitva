"use client";

import NextLink from "next/link";
import { Plate } from "@/components/system/plate";
import { Button } from "@/components/ui/button";
import { asset } from "@/lib/asset";
import { useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { formatInr } from "./format";
import { TestModeBanner } from "./test-mode-banner";

export function BagView() {
  const bag = useBag();
  if (!bag.lines.length)
    return (
      <div className="mx-auto grid max-w-md justify-items-center gap-3 text-center">
        <div className="w-48">
          <Plate src={asset("/demo/images/bell-metal-lota/hero-800.webp")} alt="" aspect="1:1" />
        </div>
        <h2 className="type-h3 mt-5 text-ink">Your bag is empty</h2>
        <p className="type-body text-text-muted">Each piece is made by a named maker. Take your time.</p>
        <Button asChild variant="primary" className="mt-5">
          <NextLink href="/collections" prefetch={false}>
            Return to the collection
          </NextLink>
        </Button>
      </div>
    );
  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-gutter">
      <section aria-label="Pieces in your bag" className="lg:col-span-8">
        <BagLines lines={bag.lines} />
      </section>
      <aside aria-label="Summary" className="grid gap-4 self-start border-t border-line pt-6 lg:col-span-4">
        <p className="flex justify-between type-body">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatInr(bag.subtotalMinor)}</span>
        </p>
        <p className="type-small text-text-muted">Shipping and taxes are confirmed at checkout. Prices include GST.</p>
        <Button asChild variant="primary" block>
          <NextLink href="/checkout" prefetch={false}>
            Continue to checkout
          </NextLink>
        </Button>
        <TestModeBanner />
      </aside>
    </div>
  );
}
