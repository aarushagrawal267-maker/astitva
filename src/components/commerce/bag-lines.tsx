"use client";

import NextLink from "next/link";
import { Plate } from "@/components/system/plate";
import { Select } from "@/components/ui/select";
import { lineMeta } from "./piece-meta";
import { removeFromBag, setQty, type BagLine } from "./bag-store";
import { formatInr } from "./format";
import "./commerce.css";

/**
 * The pieces in the bag, as a ruled ledger: a 4:5 plate (the piece's hero, or its craft's render so it
 * is never empty), the title, craft · region, edition and lead time, then quantity and Remove. A
 * one-of-a-kind piece has no quantity control: there is only one.
 */
export function BagLines({ lines, variant = "page" }: { lines: BagLine[]; variant?: "page" | "drawer" }) {
  return (
    <ul className="cm-lines" data-variant={variant}>
      {lines.map((l) => {
        const meta = lineMeta(l.slug);
        const qtyId = `qty-${variant}-${l.slug}`;
        return (
          <li key={l.slug} className="cm-line">
            <NextLink href={`/piece/${l.slug}`} prefetch={false} tabIndex={-1} aria-hidden="true">
              <Plate src={meta.image} fallbackSrc={meta.fallback} alt="" aspect="4:5" />
            </NextLink>
            <div className="cm-line__body">
              <div className="cm-line__head">
                <div className="min-w-0">
                  <p className="cm-line__title type-card-title m-0 text-ink">
                    <NextLink href={`/piece/${l.slug}`} prefetch={false}>
                      {l.title}
                    </NextLink>
                  </p>
                  <p className="cm-line__meta type-small text-text-muted">{meta.craft}</p>
                  {variant === "page" ? (
                    <p className="cm-line__meta type-small text-text-muted">
                      {meta.edition} · {meta.lead}
                    </p>
                  ) : null}
                </div>
                <span className="cm-line__amount type-body">{formatInr(l.priceMinor * l.qty)}</span>
              </div>
              <div className="cm-line__controls">
                {l.maxQty > 1 ? (
                  <div className="cm-qty">
                    <label htmlFor={qtyId} className="type-small text-text-muted">
                      Quantity
                    </label>
                    <Select id={qtyId} value={l.qty} onChange={(e) => setQty(l.slug, Number(e.target.value))}>
                      {Array.from({ length: l.maxQty }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : (
                  <span className="type-small text-text-muted">One of a kind · quantity 1</span>
                )}
                {l.qty > 1 ? (
                  <span className="type-small text-text-muted tabular-nums">{formatInr(l.priceMinor)} each</span>
                ) : null}
                <button type="button" className="btn btn-text cm-line__remove type-small" onClick={() => removeFromBag(l.slug)}>
                  Remove<span className="sr-only"> {l.title}</span>
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
