import type { Piece } from "@/content/types";
import { Split } from "@/components/system";
import { formatMoney, ledgerRows } from "./format";
import "./piece.css";

/**
 * Where the price goes (§5B.7 the ledger): a bahi-khata ruled panel. A 12 px bar (artisan pay --gold,
 * materials #A8743A, packaging & insurance --cream, ASTITVA overhead & margin #B9A68C, taxes
 * --sandstone; each ≥ 3:1 on the band) with 2 px gaps; the bar is decoration (aria-hidden) and a real table carries the data,
 * each row keyed to its segment by a swatch. The page wraps it in a sandstone Section (id="ledger").
 */
export function PriceLedger({ piece }: { piece: Piece }) {
  const { rows, total, artisanShare } = ledgerRows(piece);
  const fmt = (minor: number) => formatMoney({ amountMinor: minor, currency: "INR" });
  const pct = (minor: number) => `${Math.round((minor / total) * 100)}%`;
  // The artisan's share of what the buyer pays (GST included), and of the price before GST.
  const ofPaid = total > 0 ? Math.round((piece.ledger.artisan / total) * 100) : 0;
  const share = ofPaid === 50 ? "half of what you pay" : `${ofPaid}% of what you pay`;
  const fig = (minor: number) => <span className="pc-fig">{fmt(minor)}</span>;
  return (
    <Split
      aside={
        <>
          <p className="pc-ledger-intro type-body-l">Every commission is priced from a cost sheet agreed with the maker before work begins. This is how {fig(total)} divides.</p>
          <p className="pc-ledger-note type-small">
            Agreed artisan pay for this piece is {fig(piece.ledger.artisan)}: {share} ({artisanShare}% before GST). Cost sheet version 1, demonstration figures. Delivery is shown separately at checkout.
          </p>
        </>
      }
    >
      <div aria-hidden="true" className="pc-ledger-bar">
        {rows.map((r) => (
          <span key={r.key} data-part={r.key} style={{ flexGrow: r.minor, flexBasis: 0 }} />
        ))}
      </div>
      <table className="pc-ledger-table">
        <caption className="sr-only">Price components for {piece.title}, in Indian rupees</caption>
        <thead>
          <tr className="type-label">
            <th scope="col">Component</th>
            <th scope="col" className="pc-num pc-share">
              Share
            </th>
            <th scope="col" className="pc-num">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">
                <span className="pc-ledger-label">
                  <span className="pc-swatch" data-part={r.key} aria-hidden="true" />
                  {r.label}
                </span>
              </th>
              <td className="pc-num pc-share">{pct(r.minor)}</td>
              <td className="pc-num">{fmt(r.minor)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="text-start">
              Price
            </th>
            <td className="pc-num pc-share" />
            <td className="pc-num">{fmt(total)}</td>
          </tr>
        </tfoot>
      </table>
    </Split>
  );
}
