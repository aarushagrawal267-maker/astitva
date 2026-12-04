import type { Metadata } from "next";
import { EditorialPage } from "@/components/editorial";
import { DemoBadge, Link } from "@/components/ui";
import { ledgerRows } from "@/components/piece/format";
import { formatINR, getPieces } from "@/content";

export const metadata: Metadata = { title: "How made to order works", description: "How a commission moves from your order to the maker's bench, how long it takes and how a price is built." };

/** /house/model (§3.10): the commission flow, making times and an illustrative cost sheet from a demo piece. */
export default function HouseModelPage() {
  const pieces = getPieces();
  const shortest = Math.min(...pieces.map((p) => p.leadWeeks[0]));
  const longest = Math.max(...pieces.map((p) => p.leadWeeks[1]));
  const example = pieces[0];
  return (
    <EditorialPage eyebrow="The House" title="How made to order works" dek="We hold no inventory. Every piece is made for the person who commissions it, by a named maker, on the maker's own schedule.">
      <h2>From commission to your door</h2>
      <ol>
        <li>You commission a piece. Nothing is charged in this preview; payments open later.</li>
        <li>The maker accepts the commission and confirms the making time. Until then you can cancel free of charge.</li>
        <li>The piece is made by hand, then checked by the house, signed, numbered and photographed for its certificate.</li>
        <li>It is packed, insured and shipped, and the certificate is issued in your name.</li>
      </ol>
      <h2>Making times</h2>
      <p>
        Across the pieces shown here, making takes between {shortest} and {longest} weeks. Each piece page shows its own range and an estimated delivery week.
      </p>
      {example ? (
        <>
          <h2>How a price is built</h2>
          <p>
            An illustrative cost sheet for <Link href={`/piece/${example.slug}`}>{example.title}</Link> <DemoBadge />, at {formatINR(example.price)}:
          </p>
          <dl>
            {ledgerRows(example).rows.map((row) => (
              <div key={row.key} className="flex justify-between gap-6 border-b border-line py-2">
                <dt>{row.label}</dt>
                <dd className="tabular-nums">{formatINR({ amountMinor: row.minor })}</dd>
              </div>
            ))}
          </dl>
          <p className="type-caption">Illustrative figures for a demonstration piece, not a record of a real sale.</p>
        </>
      ) : null}
      <p>
        <Link href="/house/charter">Our charter with makers</Link> · <Link href="/legal/returns-and-cancellations">Returns and cancellations</Link>
      </p>
    </EditorialPage>
  );
}
