"use client";

import NextLink from "next/link";
import { getCraft, getPiece } from "@/content";
import { Plate } from "@/components/system/plate";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { removeFromBag, setQty, type BagLine } from "./bag-store";
import { formatInr } from "./format";

/** One plate per line (1:1 thumbnail): the piece's hero, or its craft's render, so it is never empty. */
function LinePlate({ slug, title }: { slug: string; title: string }) {
  const piece = getPiece(slug);
  const craft = piece ? getCraft(piece.craftSlug) : null;
  return <Plate src={piece?.images.hero} fallbackSrc={craft?.image} alt={title} aspect="1:1" />;
}

export function BagLines({ lines }: { lines: BagLine[] }) {
  return (
    <ul className="border-t border-line">
      {lines.map((l) => (
        <li key={l.slug} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-5 gap-y-3 border-b border-line py-6">
          <div className="row-span-2">
            <LinePlate slug={l.slug} title={l.title} />
          </div>
          <div className="min-w-0">
            <p className="type-card-title text-ink">
              <NextLink href={`/piece/${l.slug}`} prefetch={false} className="no-underline">
                {l.title}
              </NextLink>
            </p>
            <p className="type-small text-teak">{formatInr(l.priceMinor)} each</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="w-24">
              <Select value={l.qty} onChange={(e) => setQty(l.slug, Number(e.target.value))} aria-label={`Quantity for ${l.title}`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </div>
            <span className="type-numerals tabular-nums">{formatInr(l.priceMinor * l.qty)}</span>
            <Button variant="secondary" className="ms-auto" onClick={() => removeFromBag(l.slug)}>
              Remove<span className="sr-only"> {l.title}</span>
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
