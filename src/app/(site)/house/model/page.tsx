import type { Metadata } from "next";
import { ABOUT_CRUMB, RelatedLinks } from "@/components/editorial";
import { ledgerRows } from "@/components/piece/format";
import { RuledSteps } from "@/components/services";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { Prose } from "@/components/ui";
import { formatINR, getPieces } from "@/content";

export const metadata: Metadata = { title: "How made to order works", description: "How a commission moves from your order to the maker's bench, how long it takes and how a price is built." };

/** /house/model (§3.10): the commission flow, making times and an illustrative cost sheet from a demo piece. */
export default function HouseModelPage() {
  const pieces = getPieces();
  const shortest = Math.min(...pieces.map((p) => p.leadWeeks[0]));
  const longest = Math.max(...pieces.map((p) => p.leadWeeks[1]));
  const example = pieces[0];
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB]}
        label="How we work"
        title="How made to order works"
        standfirst="We hold no inventory. Every piece is made for the person who commissions it, by a named maker, on the maker's own schedule."
      />
      <Section heading={{ title: "From commission to your door" }}>
        <RuledSteps steps={[
          { title: "You commission a piece", body: "Nothing is charged in this preview; payments open later." },
          { title: "The maker accepts", body: "The maker accepts the commission and confirms the making time. Until then you can cancel free of charge." },
          { title: "Made, checked and signed", body: "The piece is made by hand, then checked by the house, signed, numbered and photographed for its certificate." },
          { title: "Shipped with its certificate", body: "It is packed, insured and shipped, and the certificate is issued in your name." },
        ]} />
      </Section>
      <Section heading={{ title: "Making times" }}>
        <Prose>
          <p>Across the pieces shown here, making takes between {shortest} and {longest} weeks. Each piece page shows its own range and an estimated delivery week.</p>
        </Prose>
      </Section>
      {example ? (
        <Section tone="sandstone" aria-labelledby="price-title">
          <Split
            aside={
              <SectionHeading
                id="price-title"
                title="How a price is built"
                intro={<>An illustrative cost sheet for <TextLink href={`/piece/${example.slug}`} plain>{example.title}</TextLink>, at {formatINR(example.price)}.</>}
              />
            }
          >
            <dl className="border-t border-line">
              {ledgerRows(example).rows.map((row) => (
                <div key={row.key} className="flex justify-between gap-6 border-b border-line py-3 type-body">
                  <dt>{row.label}</dt>
                  <dd className="tabular-nums">{formatINR({ amountMinor: row.minor })}</dd>
                </div>
              ))}
            </dl>
            <p className="type-caption mt-4">Illustrative figures for a demonstration piece, not a record of a real sale.</p>
          </Split>
        </Section>
      ) : null}
      <RelatedLinks links={[{ label: "Our charter with makers", href: "/house/charter" }, { label: "Returns and cancellations", href: "/legal/returns-and-cancellations" }]} />
    </>
  );
}
