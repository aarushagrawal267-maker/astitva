"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

const DEMO_STAGES = ["Commissioned", "In the workshop", "Quality check", "Dispatched", "Delivered"];
export const DEMO_ORDER_REF = "AST-DEMO01";

export function TrackForm({ initialRef = "" }: { initialRef?: string }) {
  const [ref, setRef] = useState(initialRef);
  const [shown, setShown] = useState<string | null>(initialRef || null);
  const submit = (e: FormEvent) => { e.preventDefault(); setShown(ref.trim().toUpperCase()); };
  const current = shown === DEMO_ORDER_REF ? 2 : 0;
  return (
    <div className="grid max-w-xl gap-10">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-4">
        <Field label="Order reference" required className="min-w-0 flex-1">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={DEMO_ORDER_REF} autoComplete="off" />
        </Field>
        <Button type="submit" variant="primary">Track</Button>
      </form>
      {shown && (
        <section aria-live="polite" aria-label={`Status of ${shown}`} className="grid gap-5 border-t border-line pt-6">
          <h2 className="type-h3 text-ink">Order <span className="tabular-nums" translate="no">{shown}</span></h2>
          <ol className="grid gap-3 type-body">
            {DEMO_STAGES.map((s, i) => (
              <li key={s} aria-current={i === current ? "step" : undefined} className={cn(i <= current ? "text-ink" : "text-teak")}>
                <span aria-hidden="true">{i < current ? "✓ " : i === current ? "● " : "○ "}</span>{s}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
