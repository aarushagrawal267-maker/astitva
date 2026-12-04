"use client";

import Link from "next/link";
import { useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { formatInr } from "./format";

export function BagView() {
  const bag = useBag();
  if (!bag.lines.length)
    return (
      <p className="py-8">
        Your bag is empty. <Link href="/" className="underline">Return to the collection</Link>.
      </p>
    );
  return (
    <div className="grid gap-8 md:grid-cols-[1fr_20rem]">
      <section aria-label="Pieces in your bag"><BagLines lines={bag.lines} /></section>
      <aside aria-label="Summary" className="space-y-3 self-start border p-5">
        <p className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatInr(bag.subtotalMinor)}</span></p>
        <p className="text-sm opacity-75">Shipping and taxes are confirmed at checkout. Prices include GST.</p>
        <Link href="/checkout" className="block bg-black px-4 py-3 text-center text-white">Continue to checkout</Link>
      </aside>
    </div>
  );
}
