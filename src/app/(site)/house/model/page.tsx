import type { Metadata } from "next";
import { ABOUT_CRUMB, AboutNav, NextChapter } from "@/components/editorial";
import { ledgerRows } from "@/components/piece/format";
import { RuledSteps } from "@/components/services";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { formatINR, getPieces } from "@/content";

export const metadata: Metadata = { title: "How made to order works", description: "How a commission moves from your order to the maker's bench, how long it takes and how a price is built." };

/** /house/model (§3.10): the commission flow, making times and an illustrative cost sheet from a demo piece. */
export default function HouseModelPage() {
  const pieces = getPieces();
  const shortest = Math.min(...pieces.map((p) => p.leadWeeks[0]));
  const longest = Math.max(...pieces.map((p) => p.leadWeeks[1]));
  const example = pieces[0];
  const ledger = example ? ledgerRows(example) : null;
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB]}
        label="How we work"
        title="How made to order works"
        standfirst="We hold no inventory. Every piece is made for the person who commissions it, by a named maker, on the maker’s own schedule."
        plate={{ src: "/demo/images/longpi-kettle/hero.webp", alt: "A black Longpi stoneware kettle with a cane-wrapped handle", caption: "Longpi kettle, Ukhrul", demo: true }}
      />
      <AboutNav current="/house/model" />

      <Section aria-labelledby="model-steps">
        <Split
          aside={
            <SectionHeading
              id="model-steps"
              title="From commission to your door"
              intro="Four steps. While your piece is made, its making journal keeps you informed."
            />
          }
        >
          <RuledSteps
            steps={[
              { title: "You commission a piece", body: "Nothing is charged in this preview; payments open later." },
              { title: "The maker accepts", body: "The maker accepts the commission and confirms the making time. Until then you can cancel free of charge." },
              { title: "Made, checked and signed", body: "The piece is made by hand, then checked by the house, signed, numbered and photographed for its certificate." },
              { title: "Shipped with its certificate", body: "It is packed, insured and shipped, and the certificate is issued in your name." },
            ]}
          />
          <div className="mt-8">
            <TextLink href="/legal/returns-and-cancellations">Returns and cancellations</TextLink>
          </div>
        </Split>
      </Section>

      <Section aria-labelledby="model-times">
        <Split aside={<SectionHeading id="model-times" title="Making times" />}>
          <p className="m-0 font-serif text-[clamp(3rem,2.4rem+2.4vw,4.5rem)] leading-none text-text tabular-nums">
            {shortest}–{longest} <span className="type-h3">weeks</span>
          </p>
          <p className="type-body-l mt-6 mb-0 max-w-[52ch] text-text">
            Across the pieces shown here, making takes between {shortest} and {longest} weeks. Each piece page shows its own range and an
            estimated delivery week. The making time is shown before the price, never hidden.
          </p>
        </Split>
      </Section>

      {example && ledger ? (
        <Section tone="sandstone" aria-labelledby="price-title">
          <Split
            aside={
              <SectionHeading
                id="price-title"
                title="How a price is built"
                intro={
                  <>
                    An illustrative cost sheet for{" "}
                    <TextLink href={`/piece/${example.slug}`} plain>
                      {example.title}
                    </TextLink>
                    , at {formatINR(example.price)}.
                  </>
                }
              />
            }
          >
            <dl className="m-0 border-t border-line">
              {ledger.rows.map((row) => (
                <div key={row.key} className="flex justify-between gap-6 border-b border-line py-4 type-body">
                  <dt className="text-text">{row.label}</dt>
                  <dd className="m-0 tabular-nums text-text">{formatINR({ amountMinor: row.minor })}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-6 border-b border-line-strong py-4">
                <dt className="type-card-title text-text">Price</dt>
                <dd className="type-card-title m-0 tabular-nums text-text">{formatINR({ amountMinor: ledger.total })}</dd>
              </div>
            </dl>
            <p className="type-caption mt-4 mb-0 text-text-muted">Illustrative figures for a demonstration piece, not a record of a real sale.</p>
          </Split>
        </Section>
      ) : null}

      <NextChapter current="/house/model" />
    </>
  );
}
