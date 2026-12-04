"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { clearBag, useBag, type BagLine } from "./bag-store";
import { formatInr } from "./format";

const STEPS = ["Details", "Delivery", "Review", "Pay"] as const;
type Details = { email: string; name: string; phone: string; line1: string; city: string; state: string; pin: string };
const SHIPPING = {
  standard: { label: "Insured standard (7–10 days)", minor: 0 },
  express: { label: "Insured express (3–5 days)", minor: 150_000 },
} as const;
type ShipKey = keyof typeof SHIPPING;
type Placed = { ref: string; lines: BagLine[]; totalMinor: number; details: Details; ship: ShipKey };

function Field({ label, name, value, onChange, type = "text", autoComplete, pattern }: {
  label: string; name: keyof Details; value: string; onChange: (n: keyof Details, v: string) => void;
  type?: string; autoComplete?: string; pattern?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm">{label}</label>
      <input id={id} name={name} type={type} required autoComplete={autoComplete} pattern={pattern}
        value={value} onChange={(e) => onChange(name, e.target.value)} className="border px-3 py-2" />
    </div>
  );
}

export function CheckoutFlow() {
  const bag = useBag();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Details>({ email: "", name: "", phone: "", line1: "", city: "", state: "", pin: "" });
  const [ship, setShip] = useState<ShipKey>("standard");
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [paying, setPaying] = useState(false);
  const set = (n: keyof Details, v: string) => setD((p) => ({ ...p, [n]: v }));
  const total = bag.subtotalMinor + SHIPPING[ship].minor;

  if (placed) return <CommissionLetter order={placed} />;
  if (!bag.lines.length)
    return (
      <div className="max-w-md py-8">
        <p className="font-serif text-h3 text-ink">There is nothing to check out yet</p>
        <p className="mt-3 text-text-muted">Your bag is empty.</p>
        <Link href="/collections" className="mt-8 inline-block border border-current px-6 py-3">Return to the collection</Link>
      </div>
    );

  const next = (e: FormEvent) => { e.preventDefault(); setStep((s) => s + 1); };
  const pay = (e: FormEvent) => {
    e.preventDefault();
    setPaying(true);
    window.setTimeout(() => {
      const ref = `AST-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      setPlaced({ ref, lines: bag.lines, totalMinor: total, details: d, ship });
      clearBag();
    }, 600);
  };

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_20rem]">
      <div>
        <ol className="mb-8 flex flex-wrap gap-4 text-sm" aria-label="Checkout steps">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className={i === step ? "font-semibold underline" : "opacity-70"}>
              {i + 1}. {s}
            </li>
          ))}
        </ol>
        <h2 className="mb-4 text-xl">{STEPS[step]}</h2>
        {step === 0 && (
          <form onSubmit={next} className="grid gap-4">
            <p className="text-sm">Checking out as a guest. <Link href="/login?next=/checkout" className="underline">Sign in</Link> to use a saved address.</p>
            <Field label="Email" name="email" type="email" autoComplete="email" value={d.email} onChange={set} />
            <Field label="Full name" name="name" autoComplete="name" value={d.name} onChange={set} />
            <Field label="Phone" name="phone" type="tel" autoComplete="tel" value={d.phone} onChange={set} />
            <button className="bg-black px-4 py-3 text-white">Continue to delivery</button>
          </form>
        )}
        {step === 1 && (
          <form onSubmit={next} className="grid gap-4">
            <Field label="Address" name="line1" autoComplete="address-line1" value={d.line1} onChange={set} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="City" name="city" autoComplete="address-level2" value={d.city} onChange={set} />
              <Field label="State" name="state" autoComplete="address-level1" value={d.state} onChange={set} />
              <Field label="PIN code" name="pin" autoComplete="postal-code" pattern="[1-9][0-9]{5}" value={d.pin} onChange={set} />
            </div>
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm">Shipping</legend>
              {(Object.keys(SHIPPING) as ShipKey[]).map((k) => (
                <label key={k} className="flex items-center gap-2">
                  <input type="radio" name="ship" checked={ship === k} onChange={() => setShip(k)} />
                  {SHIPPING[k].label} — {SHIPPING[k].minor ? formatInr(SHIPPING[k].minor) : "Included"}
                </label>
              ))}
            </fieldset>
            <div className="flex gap-4">
              <button type="button" className="underline" onClick={() => setStep(0)}>Back</button>
              <button className="bg-black px-4 py-3 text-white">Review order</button>
            </div>
          </form>
        )}
        {step === 2 && (
          <form onSubmit={next} className="grid gap-4">
            <dl className="grid gap-2 text-sm">
              <dt className="font-semibold">Contact</dt><dd>{d.name} · {d.email} · {d.phone}</dd>
              <dt className="font-semibold">Deliver to</dt><dd>{d.line1}, {d.city}, {d.state} {d.pin}</dd>
              <dt className="font-semibold">Shipping</dt><dd>{SHIPPING[ship].label}</dd>
            </dl>
            <div className="flex gap-4">
              <button type="button" className="underline" onClick={() => setStep(1)}>Back</button>
              <button className="bg-black px-4 py-3 text-white">Continue to payment</button>
            </div>
          </form>
        )}
        {step === 3 && (
          <form onSubmit={pay} className="grid gap-4">
            <p className="border border-amber-400 bg-amber-50 p-4 text-sm">
              Test mode. No card details are collected and no payment will be taken.
            </p>
            <div className="flex gap-4">
              <button type="button" className="underline" onClick={() => setStep(2)}>Back</button>
              <button disabled={paying} aria-busy={paying} className="bg-black px-4 py-3 text-white disabled:opacity-60">
                {paying ? "Placing order…" : `Place test order · ${formatInr(total)}`}
              </button>
            </div>
          </form>
        )}
      </div>
      <aside aria-label="Order summary" className="self-start border p-5 text-sm">
        <ul className="space-y-2">
          {bag.lines.map((l) => (
            <li key={l.slug} className="flex justify-between gap-2"><span>{l.title} × {l.qty}</span><span className="tabular-nums">{formatInr(l.qty * l.priceMinor)}</span></li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between"><span>Shipping</span><span>{SHIPPING[ship].minor ? formatInr(SHIPPING[ship].minor) : "Included"}</span></p>
        <p className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Total (incl. GST)</span><span className="tabular-nums">{formatInr(total)}</span></p>
      </aside>
    </div>
  );
}

function CommissionLetter({ order }: { order: Placed }) {
  return (
    <article aria-labelledby="letter-title" className="mx-auto max-w-2xl border p-8 font-serif">
      <p role="status" className="mb-6 bg-amber-100 p-3 font-sans text-sm text-amber-950">Test mode — no payment was taken.</p>
      <h2 id="letter-title" className="text-2xl">A Commission Letter</h2>
      <p className="mt-4">Dear {order.details.name},</p>
      <p className="mt-3">
        Thank you. Your commission <strong>{order.ref}</strong> has been recorded. Each piece is made by hand, and we
        will write to {order.details.email} as it moves from the workshop to your door.
      </p>
      <ul className="mt-4 space-y-1">
        {order.lines.map((l) => <li key={l.slug}>{l.title} × {l.qty}</li>)}
      </ul>
      <p className="mt-4">Total {formatInr(order.totalMinor)} · {SHIPPING[order.ship].label}</p>
      <p className="mt-6">With gratitude,<br />The ASTITVA atelier</p>
      <p className="mt-6 font-sans text-sm">
        <Link href={`/track?ref=${order.ref}`} className="underline">Track this commission</Link>
      </p>
    </article>
  );
}
