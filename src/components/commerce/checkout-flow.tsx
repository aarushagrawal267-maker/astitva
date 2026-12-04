"use client";

import NextLink from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { clearBag, useBag, type BagLine } from "./bag-store";
import { formatInr } from "./format";
import { TestModeBanner } from "./test-mode-banner";

const STEPS = ["Details", "Delivery", "Review", "Pay"] as const;
type Details = { email: string; name: string; phone: string; line1: string; city: string; state: string; pin: string };
const SHIPPING = {
  standard: { label: "Insured standard (7–10 days)", minor: 0 },
  express: { label: "Insured express (3–5 days)", minor: 150_000 },
} as const;
type ShipKey = keyof typeof SHIPPING;
type Placed = { ref: string; lines: BagLine[]; totalMinor: number; details: Details; ship: ShipKey };

function DetailField({ label, name, value, onChange, type = "text", autoComplete, pattern }: {
  label: string; name: keyof Details; value: string; onChange: (n: keyof Details, v: string) => void;
  type?: string; autoComplete?: string; pattern?: string;
}) {
  return (
    <Field label={label} required>
      <Input name={name} type={type} autoComplete={autoComplete} pattern={pattern} value={value} onChange={(e) => onChange(name, e.target.value)} />
    </Field>
  );
}

/** The four steps, directly under the page header. */
function Steps({ step }: { step: number }) {
  return (
    <ol className="flex flex-wrap gap-x-8 gap-y-2 border-b border-line pb-4 type-small" aria-label="Checkout steps">
      {STEPS.map((s, i) => (
        <li
          key={s}
          aria-current={i === step ? "step" : undefined}
          className={cn(i === step ? "text-ink underline decoration-wine decoration-1 underline-offset-8" : "text-teak")}
        >
          <span className="tabular-nums">{i + 1}.</span> {s}
        </li>
      ))}
    </ol>
  );
}

function Actions({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4 pt-2">
      {onBack ? (
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
      ) : null}
      {children}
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
      <div className="grid max-w-md gap-3">
        <h2 className="type-h3 text-ink">There is nothing to check out yet</h2>
        <p className="type-body text-text-muted">Your bag is empty.</p>
        <Button asChild variant="primary" className="mt-5 justify-self-start">
          <NextLink href="/collections" prefetch={false}>
            Return to the collection
          </NextLink>
        </Button>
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
    <div className="grid gap-10">
      <Steps step={step} />
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-gutter">
        <div className="lg:col-span-7">
          <h2 className="type-h3 mb-6 text-ink">{STEPS[step]}</h2>
          {step === 0 && (
            <form onSubmit={next} className="grid gap-5">
              <p className="type-small text-text-muted">
                Checking out as a guest.{" "}
                <TextLink href="/login?next=/checkout" plain>
                  Sign in
                </TextLink>{" "}
                to use a saved address.
              </p>
              <DetailField label="Email" name="email" type="email" autoComplete="email" value={d.email} onChange={set} />
              <DetailField label="Full name" name="name" autoComplete="name" value={d.name} onChange={set} />
              <DetailField label="Phone" name="phone" type="tel" autoComplete="tel" value={d.phone} onChange={set} />
              <Actions>
                <Button type="submit" variant="primary">Continue to delivery</Button>
              </Actions>
            </form>
          )}
          {step === 1 && (
            <form onSubmit={next} className="grid gap-5">
              <DetailField label="Address" name="line1" autoComplete="address-line1" value={d.line1} onChange={set} />
              <div className="grid gap-5 sm:grid-cols-3">
                <DetailField label="City" name="city" autoComplete="address-level2" value={d.city} onChange={set} />
                <DetailField label="State" name="state" autoComplete="address-level1" value={d.state} onChange={set} />
                <DetailField label="PIN code" name="pin" autoComplete="postal-code" pattern="[1-9][0-9]{5}" value={d.pin} onChange={set} />
              </div>
              <fieldset className="grid gap-3">
                <legend className="field-label mb-2">Shipping</legend>
                {(Object.keys(SHIPPING) as ShipKey[]).map((k) => (
                  <label key={k} className="flex min-h-11 items-center gap-3 type-body">
                    <input type="radio" name="ship" checked={ship === k} onChange={() => setShip(k)} />
                    {SHIPPING[k].label} — {SHIPPING[k].minor ? formatInr(SHIPPING[k].minor) : "Included"}
                  </label>
                ))}
              </fieldset>
              <Actions onBack={() => setStep(0)}>
                <Button type="submit" variant="primary">Review order</Button>
              </Actions>
            </form>
          )}
          {step === 2 && (
            <form onSubmit={next} className="grid gap-5">
              <dl className="grid gap-4 border-t border-line pt-5">
                <div>
                  <dt className="type-label text-text-muted">Contact</dt>
                  <dd className="mt-1 type-body">{d.name} · {d.email} · {d.phone}</dd>
                </div>
                <div>
                  <dt className="type-label text-text-muted">Deliver to</dt>
                  <dd className="mt-1 type-body">{d.line1}, {d.city}, {d.state} {d.pin}</dd>
                </div>
                <div>
                  <dt className="type-label text-text-muted">Shipping</dt>
                  <dd className="mt-1 type-body">{SHIPPING[ship].label}</dd>
                </div>
              </dl>
              <Actions onBack={() => setStep(1)}>
                <Button type="submit" variant="primary">Continue to payment</Button>
              </Actions>
            </form>
          )}
          {step === 3 && (
            <form onSubmit={pay} className="grid gap-5">
              <p className="type-body border-t border-line pt-5">
                Test mode. No card details are collected and no payment will be taken.
              </p>
              <Actions onBack={() => setStep(2)}>
                <Button type="submit" variant="primary" pending={paying} pendingLabel="Placing order…">
                  {`Place test order · ${formatInr(total)}`}
                </Button>
              </Actions>
            </form>
          )}
        </div>
        <aside aria-label="Order summary" className="grid gap-3 self-start border-t border-line pt-6 type-small lg:col-span-4 lg:col-start-9">
          <ul className="grid gap-2">
            {bag.lines.map((l) => (
              <li key={l.slug} className="flex justify-between gap-2"><span>{l.title} × {l.qty}</span><span className="tabular-nums">{formatInr(l.qty * l.priceMinor)}</span></li>
            ))}
          </ul>
          <p className="flex justify-between"><span>Shipping</span><span>{SHIPPING[ship].minor ? formatInr(SHIPPING[ship].minor) : "Included"}</span></p>
          <p className="flex justify-between border-t border-line pt-3 type-body text-ink"><span>Total (incl. GST)</span><span className="tabular-nums">{formatInr(total)}</span></p>
          <TestModeBanner className="pt-2" />
        </aside>
      </div>
    </div>
  );
}

function CommissionLetter({ order }: { order: Placed }) {
  return (
    <article aria-labelledby="letter-title" className="grid max-w-2xl gap-4 border-t border-line pt-8 type-body">
      <p role="status" className="type-small text-teak">Test mode — no payment was taken.</p>
      <h2 id="letter-title" className="type-h2 text-ink">A Commission Letter</h2>
      <p className="font-serif">Dear {order.details.name},</p>
      <p className="font-serif">
        Thank you. Your commission <strong>{order.ref}</strong> has been recorded. Each piece is made by hand, and we
        will write to {order.details.email} as it moves from the workshop to your door.
      </p>
      <ul className="grid gap-1 font-serif">
        {order.lines.map((l) => <li key={l.slug}>{l.title} × {l.qty}</li>)}
      </ul>
      <p className="font-serif">Total <span className="tabular-nums">{formatInr(order.totalMinor)}</span> · {SHIPPING[order.ship].label}</p>
      <p className="font-serif">With gratitude,<br />The ASTITVA atelier</p>
      <p className="pt-4">
        <TextLink href={`/track?ref=${order.ref}`}>Track this commission</TextLink>
      </p>
    </article>
  );
}
