import type { Piece } from "@/content/types";
import { formatMoney, ledgerRows } from "./format";

/** §3.4 item 7, set as a ruled ledger: aria-hidden bar, data in a real table. */
export function PriceLedger({ piece }: { piece: Piece }) {
  const { rows, total, artisanShare } = ledgerRows(piece);
  const fmt = (minor: number) => formatMoney({ amountMinor: minor, currency: "INR" });
  return (
    <section id="ledger" aria-labelledby="ledger-heading" className="scroll-mt-28">
      <h2 id="ledger-heading" className="font-[family-name:var(--font-serif)] text-[length:var(--text-h2)]">Where the price goes</h2>
      <div aria-hidden="true" className="mt-8 flex h-3 w-full overflow-hidden">
        {rows.map((r, i) => (
          <span
            key={r.key}
            style={{ width: `${(r.minor / total) * 100}%`, opacity: 1 - i * 0.16 }}
            className={r.key === "artisan" ? "bg-[var(--color-wine)]" : "bg-[var(--color-teak)]"}
          />
        ))}
      </div>
      <table className="mt-6 w-full border-collapse text-[length:var(--text-small)]">
        <caption className="sr-only">Price components for {piece.title}, in Indian rupees</caption>
        <thead>
          <tr className="border-b border-[var(--color-line-strong)] text-left text-[length:var(--text-label)] uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
            <th scope="col" className="py-2 font-normal">Component</th>
            <th scope="col" className="py-2 text-right font-normal">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-[var(--color-line)]">
              <th scope="row" className="py-3 text-left font-normal">{r.label}</th>
              <td className="py-3 text-right font-[family-name:var(--font-mono)] tabular-nums">{fmt(r.minor)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="py-3 text-left">Price</th>
            <td className="py-3 text-right font-[family-name:var(--font-mono)] tabular-nums">{fmt(total)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-4 max-w-[60ch] text-[length:var(--text-small)]">
        Agreed artisan pay for this piece: {fmt(piece.ledger.artisan)} ({artisanShare}% of the price excluding tax and shipping), from cost sheet version 1 (demonstration figures). Delivery is shown separately at checkout.
      </p>
    </section>
  );
}
