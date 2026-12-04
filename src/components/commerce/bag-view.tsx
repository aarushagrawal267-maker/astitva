"use client";

import Link from "next/link";
import { useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { formatInr } from "./format";
import { asset } from "@/lib/asset";

export function BagView() {
  const bag = useBag();
  if (!bag.lines.length)
    return (
      <div className="mx-auto max-w-md py-16 text-center md:py-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/demo/images/bell-metal-lota/hero-800.webp")} alt="" className="mx-auto aspect-square w-48 object-cover" />
        <p className="type-h3 mt-8">Your bag is empty</p>
        <p className="mt-3 opacity-75">Each piece is made by a named maker. Take your time.</p>
        <Link href="/collections" className="mt-8 inline-block border border-current px-6 py-3">Return to the collection</Link>
      </div>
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
