"use client";

import NextLink from "next/link";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { useBag } from "./bag-store";
import { BagLines } from "./bag-lines";
import { EmptyBag } from "./empty-bag";
import { Assurances, SummarySheet, SummaryTotals } from "./order-summary";
import { TestModeBanner } from "./test-mode-banner";
import "./commerce.css";

/** The bag page: the pieces as a ruled ledger (columns 1–7) and a sticky summary sheet (columns 9–12). */
export function BagView() {
  const bag = useBag();
  if (!bag.lines.length) return <EmptyBag />;
  return (
    <div className="cm-layout">
      <section aria-labelledby="bag-pieces" className="cm-layout__main">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 id="bag-pieces" className="type-h4 m-0 text-text">
            {bag.count} {bag.count === 1 ? "piece" : "pieces"}
          </h2>
          <TextLink href="/collections/all">Continue browsing all pieces</TextLink>
        </div>
        <BagLines lines={bag.lines} />
        <p className="type-small mt-6 text-text-muted">
          Each piece is made or finished for you once your commission is confirmed. Lead times begin on
          confirmation.
        </p>
      </section>
      <aside className="cm-layout__aside">
        <SummarySheet title="Summary" headingId="bag-summary">
          <SummaryTotals subtotalMinor={bag.subtotalMinor} count={bag.count} delivery={{ minor: 0 }} />
          <p className="type-small m-0 text-text-muted">
            Insured standard delivery within India is complimentary; express is offered at checkout.
          </p>
          <Button asChild variant="primary" size="tall" block>
            <NextLink href="/checkout" prefetch={false}>
              Continue to checkout
            </NextLink>
          </Button>
          <Assurances />
          <TestModeBanner />
        </SummarySheet>
      </aside>
    </div>
  );
}
