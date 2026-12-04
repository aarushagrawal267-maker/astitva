"use client";

import { useId, useState, type FormEvent } from "react";

const DEMO_STAGES = ["Commissioned", "In the workshop", "Quality check", "Dispatched", "Delivered"];
export const DEMO_ORDER_REF = "AST-DEMO01";

export function TrackForm({ initialRef = "" }: { initialRef?: string }) {
  const id = useId();
  const [ref, setRef] = useState(initialRef);
  const [shown, setShown] = useState<string | null>(initialRef || null);
  const submit = (e: FormEvent) => { e.preventDefault(); setShown(ref.trim().toUpperCase()); };
  const current = shown === DEMO_ORDER_REF ? 2 : 0;
  return (
    <div className="grid gap-6">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={id} className="text-sm">Order reference</label>
          <input id={id} required value={ref} onChange={(e) => setRef(e.target.value)} className="border px-3 py-2" placeholder={DEMO_ORDER_REF} />
        </div>
        <button className="bg-black px-4 py-2 text-white">Track</button>
      </form>
      {shown && (
        <section aria-live="polite" aria-label={`Status of ${shown}`} className="border p-5">
          <p className="mb-3 text-sm"><span className="mr-2 border px-1 text-xs uppercase">Demo</span>Order {shown}</p>
          <ol className="grid gap-2">
            {DEMO_STAGES.map((s, i) => (
              <li key={s} aria-current={i === current ? "step" : undefined} className={i <= current ? "font-semibold" : "opacity-60"}>
                {i < current ? "✓ " : i === current ? "● " : "○ "}{s}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
