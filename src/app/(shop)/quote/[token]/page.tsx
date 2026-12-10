import type { Metadata } from "next";
import NextLink from "next/link";
import { Suspense } from "react";
import { PageHeader, Section, TextLink } from "@/components/system";
import { Button } from "@/components/ui/button";
import { getCraft, getPiece } from "@/content";
import { formatInr } from "@/components/commerce/format";
import { Assurances } from "@/components/commerce/order-summary";
import { TestModeBanner } from "@/components/commerce/test-mode-banner";
import "@/components/commerce/commerce.css";

export const metadata: Metadata = { title: "Your bespoke quote", robots: { index: false } };

type Params = Promise<{ token: string }>;

/**
 * The demonstration quote link is prerendered (the static export has only this one); a server build
 * still answers any other token at request time.
 */
export function generateStaticParams() {
  return [{ token: "DEMO-0001" }];
}

/** The quote reference is the only per-request value, so it streams in; the rest is the static shell. */
async function QuoteReference({ params }: { params: Params }) {
  const { token } = await params;
  return <>Quote {token.slice(0, 12)}</>;
}

const PRICE_MINOR = 6_500_000;
const reference = getPiece("pattachitra-panel");
const craft = getCraft("pattachitra");

const TERMS: [string, string][] = [
  ["Piece", "Hand-painted Pattachitra scroll"],
  ["Size", "120 × 60 cm, on treated cotton"],
  ["Craft", craft ? `${craft.name} · ${craft.region}, ${craft.state}` : "Pattachitra"],
  ["Maker", "A named Pattachitra master, introduced on confirmation"],
  ["Lead time", "10–12 weeks from confirmation"],
  ["Valid until", "14 days from issue"],
];

export default function QuotePage({ params }: { params: Params }) {
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Bespoke commissions", href: "/bespoke" }]}
        label={
          <Suspense fallback={<>Quote</>}>
            <QuoteReference params={params} />
          </Suspense>
        }
        title="Your bespoke quote"
        standfirst="A scroll painted for you alone in the Puri tradition: natural pigments on chalk-primed cloth, with a narrative of your choosing."
        plate={{ src: reference?.images.hero, fallbackSrc: craft?.image, alt: "A Pattachitra panel, shown for reference", caption: "For reference: a Pattachitra panel", demo: true }}
      />
      <Section>
        <div className="cm-layout">
          <section aria-labelledby="quote-terms" className="cm-layout__main cm-quote">
            <div className="grid gap-6">
              <h2 id="quote-terms" className="type-h3 m-0 text-text">
                The commission
              </h2>
              <dl className="cm-review type-body">
                {TERMS.map(([k, v]) => (
                  <div key={k}>
                    <dt className="type-small">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="grid gap-4">
              <h2 className="type-h4 m-0 text-text">Included</h2>
              <Assurances />
              <p className="type-small m-0 text-text-muted">
                Sketches for your approval before painting begins, and photographs from the workshop as it
                takes shape.
              </p>
            </div>
          </section>
          <aside className="cm-layout__aside">
            <section aria-labelledby="quote-price" className="cm-sheet">
              <h2 id="quote-price" className="cm-sheet__title type-h4 text-text">
                Your quote
              </h2>
              <div className="grid gap-6">
                <dl className="cm-rows type-body">
                  <div>
                    <dt>Commission</dt>
                    <dd>{formatInr(PRICE_MINOR)}</dd>
                  </div>
                  <div>
                    <dt>Insured delivery</dt>
                    <dd>Complimentary</dd>
                  </div>
                  <div className="cm-rows__total">
                    <dt>
                      Total <span className="type-small text-text-muted">incl. GST</span>
                    </dt>
                    <dd>{formatInr(PRICE_MINOR)}</dd>
                  </div>
                </dl>
                <p className="type-small m-0 text-text-muted">
                  This is a demonstration quote. Accepting a quote online opens when payments go live; until
                  then, the house confirms each commission in writing.
                </p>
                <Button asChild variant="primary" size="tall" block>
                  <NextLink href="/contact" prefetch={false}>
                    Discuss this quote
                  </NextLink>
                </Button>
                <TextLink href="/bespoke" className="justify-self-center">
                  About bespoke commissions
                </TextLink>
                <TestModeBanner />
              </div>
            </section>
          </aside>
        </div>
      </Section>
    </>
  );
}
