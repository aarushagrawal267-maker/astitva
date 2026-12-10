"use client";

import type { ReactNode } from "react";
import { Plate } from "@/components/system/plate";
import { CheckIcon } from "@/components/ui/icons";
import type { BagLine } from "./bag-store";
import { formatInr } from "./format";
import { lineMeta } from "./piece-meta";
import "./commerce.css";

/** The promises that travel with every piece; shown under the totals in the bag and at checkout. */
export const ASSURANCES = [
  "Signed and numbered by the maker",
  "Certificate of provenance, verifiable online",
  "Insured door to door, signed for on delivery",
] as const;

export function Assurances() {
  return (
    <ul className="cm-assure type-small text-text-muted">
      {ASSURANCES.map((a) => (
        <li key={a}>
          <CheckIcon aria-hidden="true" />
          <span>{a}</span>
        </li>
      ))}
    </ul>
  );
}

/** The pieces as compact rows: thumbnail, title × qty, amount. */
export function SummaryLines({ lines }: { lines: BagLine[] }) {
  return (
    <ul className="cm-mini">
      {lines.map((l) => {
        const meta = lineMeta(l.slug);
        return (
          <li key={l.slug}>
            <Plate src={meta.image} fallbackSrc={meta.fallback} alt="" aspect="1:1" />
            <div className="min-w-0">
              <p className="type-small m-0 text-text">{l.title}</p>
              <p className="type-caption m-0 text-text-muted">
                {meta.craft}
                {l.qty > 1 ? ` · ${l.qty} pieces` : ""}
              </p>
            </div>
            <span className="cm-mini__amount type-small">{formatInr(l.priceMinor * l.qty)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Subtotal, delivery and the total, as ledger rows. `delivery` is a label when it is not yet chosen. */
export function SummaryTotals({ subtotalMinor, count, delivery }: { subtotalMinor: number; count: number; delivery: { minor: number } | string }) {
  const deliveryMinor = typeof delivery === "string" ? 0 : delivery.minor;
  return (
    <dl className="cm-rows type-body">
      <div>
        <dt>
          Subtotal <span className="type-small">({count} {count === 1 ? "piece" : "pieces"})</span>
        </dt>
        <dd>{formatInr(subtotalMinor)}</dd>
      </div>
      <div>
        <dt>Insured delivery</dt>
        <dd>{typeof delivery === "string" ? delivery : delivery.minor ? formatInr(delivery.minor) : "Complimentary"}</dd>
      </div>
      <div className="cm-rows__total">
        <dt>
          Total <span className="type-small text-text-muted">incl. GST</span>
        </dt>
        <dd>{formatInr(subtotalMinor + deliveryMinor)}</dd>
      </div>
    </dl>
  );
}

/** The summary sheet: a heading, optional lines, the totals, then whatever the page adds below. */
export function SummarySheet({ title, headingId, children }: { title: string; headingId: string; children: ReactNode }) {
  return (
    <section aria-labelledby={headingId} className="cm-sheet">
      <h2 id={headingId} className="cm-sheet__title type-h4 text-text">
        {title}
      </h2>
      <div className="grid gap-6">{children}</div>
    </section>
  );
}
