"use client";

import { removeFromBag, setQty, type BagLine } from "./bag-store";
import { formatInr } from "./format";

export function BagLines({ lines }: { lines: BagLine[] }) {
  return (
    <ul className="divide-y divide-[var(--color-rule,#d8d2c4)]">
      {lines.map((l) => (
        <li key={l.slug} className="flex flex-wrap items-center gap-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{l.title}</p>
            <p className="text-sm opacity-75">{formatInr(l.priceMinor)} each · Demo price</p>
          </div>
          <label className="text-sm">
            <span className="sr-only">Quantity for {l.title}</span>
            <select
              value={l.qty}
              onChange={(e) => setQty(l.slug, Number(e.target.value))}
              className="border px-2 py-1"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <span className="w-28 text-right tabular-nums">{formatInr(l.priceMinor * l.qty)}</span>
          <button type="button" className="text-sm underline" onClick={() => removeFromBag(l.slug)}>
            Remove<span className="sr-only"> {l.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
