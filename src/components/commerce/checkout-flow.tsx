"use client";

import NextLink from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { ChevronDownIcon } from "@/components/ui/icons";
import { Input, Textarea } from "@/components/ui/input";
import { submitToHouse } from "@/lib/forms/submit";
import { clearBag, useBag, type BagLine } from "./bag-store";
import { addressLines, CommissionLetter, formatNeededBy, GIFT_MESSAGE_MAX, type CheckoutDetails, type PlacedCommission } from "./commission-letter";
import { newCommissionRef, saveCommission } from "./commission-store";
import { EmptyBag } from "./empty-bag";
import { formatInr } from "./format";
import { Assurances, SummaryLines, SummarySheet, SummaryTotals } from "./order-summary";
import { DELIVERY, type DeliveryKey } from "./piece-meta";
import { TestModeBanner } from "./test-mode-banner";
import "./commerce.css";

const STEPS = ["Details", "Delivery", "Review", "Payment"] as const;
type Errors = Partial<Record<keyof CheckoutDetails | "terms", string | undefined>>;
/** The text fields of the form (everything but the gift switch). */
type TextKey = Exclude<keyof CheckoutDetails, "gift">;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s()-]{8,}$/;
const PIN = /^[1-9]\d{5}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today as yyyy-mm-dd in the visitor's own time zone (the date input's floor for "Needed by"). */
function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function validate(step: number, d: CheckoutDetails, agreed: boolean): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!d.email.trim()) e.email = "Enter your email address.";
    else if (!EMAIL.test(d.email.trim())) e.email = "Enter an email address in the form name@example.com.";
    if (!d.name.trim()) e.name = "Enter your full name.";
    if (!d.phone.trim()) e.phone = "Enter a phone number for the courier.";
    else if (!PHONE.test(d.phone.trim())) e.phone = "Enter a phone number with country code, for example +91 98200 00000.";
  }
  if (step === 1) {
    if (!d.line1.trim()) e.line1 = "Enter the house or flat number and street.";
    if (!d.city.trim()) e.city = "Enter the city.";
    if (!d.state.trim()) e.state = "Enter the state.";
    if (!PIN.test(d.pin.trim())) e.pin = "Enter the six-digit PIN code.";
    if (d.gift) {
      if (!d.giftName.trim()) e.giftName = "Enter the name of the person receiving the gift.";
      if (!d.giftPhone.trim()) e.giftPhone = "Enter the recipient's phone number for the courier.";
      else if (!PHONE.test(d.giftPhone.trim())) e.giftPhone = "Enter a phone number with country code, for example +91 98200 00000.";
      if (d.giftMessage.length > GIFT_MESSAGE_MAX) e.giftMessage = `Keep the card message to ${GIFT_MESSAGE_MAX} characters or fewer.`;
      const by = d.giftNeededBy.trim();
      if (by && !ISO_DATE.test(by)) e.giftNeededBy = "Enter the date as day, month and year.";
      else if (by && by < todayIso()) e.giftNeededBy = "Choose today or a later date.";
    }
  }
  if (step === 3 && !agreed) e.terms = "Confirm that you have read the terms of sale.";
  return e;
}

/** Steps 1–4 under the page header. Completed steps can be revisited; later steps cannot be skipped to. */
function Steps({ step, onGo }: { step: number; onGo: (n: number) => void }) {
  return (
    <nav aria-label="Checkout progress">
      <p className="type-small mb-3 text-text-muted sm:sr-only">
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </p>
      <ol className="cm-steps">
        {STEPS.map((s, i) => {
          const state = i < step ? "done" : i === step ? "current" : "next";
          const inner = (
            <>
              <span className="cm-steps__num type-label">{String(i + 1).padStart(2, "0")}</span>
              <span className="cm-steps__name type-small">{s}</span>
            </>
          );
          return (
            <li key={s} data-state={state} aria-current={i === step ? "step" : undefined}>
              {state === "done" ? (
                <button type="button" onClick={() => onGo(i)} aria-label={`${s}, completed. Return to this step`}>
                  {inner}
                </button>
              ) : (
                <span aria-label={state === "next" ? `${s}, not yet` : s}>{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function PaneHead({ title, intro, headingRef }: { title: string; intro?: ReactNode; headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <div className="cm-pane__head">
      <h2 ref={headingRef} tabIndex={-1} className="type-h3 m-0 text-text outline-none">
        {title}
      </h2>
      {intro ? <p className="type-body m-0 text-text-muted">{intro}</p> : null}
    </div>
  );
}

function Actions({ onBack, backLabel = "Back", children }: { onBack?: () => void; backLabel?: string; children: ReactNode }) {
  return (
    <div className="cm-actions">
      {children}
      {onBack ? (
        <Button variant="text" onClick={onBack}>
          {backLabel}
        </Button>
      ) : null}
    </div>
  );
}

/** The emailed commission request: customer, delivery, pieces and totals. Never payment or card data. */
function commissionEmail(ref: string, d: CheckoutDetails, lines: BagLine[], subtotalMinor: number, ship: DeliveryKey) {
  const delivery = DELIVERY[ship];
  const count = lines.reduce((n, l) => n + l.qty, 0);
  return {
    form: "commission-request" as const,
    subject: `Commission request ${ref} · ${d.name.trim()}`,
    replyTo: d.email.trim(),
    fields: {
      Reference: ref,
      Name: d.name,
      Email: d.email,
      Phone: d.phone,
      "Delivery address": addressLines(d).join("\n"),
      "Postal code": d.pin,
      "Delivery method": `${delivery.label} (${delivery.detail})`,
      "Delivery charge": delivery.minor ? formatInr(delivery.minor) : "Complimentary",
      Gift: d.gift ? "Yes" : "No",
      ...(d.gift
        ? {
            "Recipient name": d.giftName,
            "Recipient phone": d.giftPhone,
            "Card message": d.giftMessage,
            "Needed by": d.giftNeededBy ? `${formatNeededBy(d.giftNeededBy)} (${d.giftNeededBy})` : "",
          }
        : {}),
      Pieces: lines
        .map((l) => `${l.title} (${l.slug}) × ${l.qty} at ${formatInr(l.priceMinor)} each = ${formatInr(l.priceMinor * l.qty)}`)
        .join("\n"),
      "Number of pieces": count,
      Subtotal: formatInr(subtotalMinor),
      "Total (incl. GST)": formatInr(subtotalMinor + delivery.minor),
      Mode: "Test mode — no payment was taken",
    },
  };
}

export function CheckoutFlow() {
  const bag = useBag();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<CheckoutDetails>({ email: "", name: "", phone: "", line1: "", line2: "", city: "", state: "", pin: "", gift: false, giftName: "", giftPhone: "", giftMessage: "", giftNeededBy: "" });
  const [ship, setShip] = useState<DeliveryKey>("standard");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [placed, setPlaced] = useState<PlacedCommission | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // After a step change (not on first render), move focus to the new step's heading.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest(".cm-checkout")?.scrollIntoView({ block: "start" });
  }, [step]);

  if (placed) return <CommissionLetter order={placed} />;
  if (!bag.lines.length) return <EmptyBag title="There is nothing to check out yet" />;

  const delivery = DELIVERY[ship];
  const total = bag.subtotalMinor + delivery.minor;

  const set = (n: TextKey, v: string) => {
    setD((p) => ({ ...p, [n]: v }));
    if (errors[n]) setErrors((p) => ({ ...p, [n]: undefined }));
  };

  const go = (n: number) => {
    moved.current = true;
    setErrors({});
    setSendError(null);
    setStep(n);
  };

  const check = (): boolean => {
    const found = validate(step, d, agreed);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`co-${first}`)?.focus();
      return false;
    }
    return true;
  };

  const next = (e: FormEvent) => {
    e.preventDefault();
    if (check()) go(step + 1);
  };

  const place = async (e: FormEvent) => {
    e.preventDefault();
    if (!check() || sending) return;
    setSending(true);
    setSendError(null);
    const ref = newCommissionRef();
    const lines = bag.lines;
    const subtotalMinor = bag.subtotalMinor;
    const result = await submitToHouse(commissionEmail(ref, d, lines, subtotalMinor, ship));
    if (!result.ok) {
      setSending(false);
      setSendError(result.error);
      requestAnimationFrame(() => errorBox.current?.focus());
      return;
    }
    const placedAt = new Date().toISOString();
    saveCommission({ ref, placedAt, pieces: lines.map((l) => ({ slug: l.slug, title: l.title, qty: l.qty })), totalMinor: subtotalMinor + DELIVERY[ship].minor });
    setPlaced({ ref, placedAt, lines, subtotalMinor, ship, details: d });
    clearBag();
  };

  const setGift = (on: boolean) => {
    setD((p) => ({ ...p, gift: on }));
    if (!on) setErrors((p) => ({ ...p, giftName: undefined, giftPhone: undefined, giftMessage: undefined, giftNeededBy: undefined }));
  };

  const field = (name: TextKey, label: string, props: { type?: string; autoComplete?: string; inputMode?: "numeric" | "tel" | "email"; hint?: string; optional?: boolean; className?: string; min?: string } = {}) => (
    <Field
      id={`co-${name}`}
      label={label}
      required={!props.optional}
      optional={props.optional ?? false}
      error={errors[name]}
      {...(props.hint ? { hint: props.hint } : {})}
      {...(props.className ? { className: props.className } : {})}
    >
      <Input
        name={name}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        min={props.min}
        value={d[name]}
        onChange={(e) => set(name, e.target.value)}
      />
    </Field>
  );

  const summaryBody = (
    <>
      <SummaryLines lines={bag.lines} />
      <SummaryTotals subtotalMinor={bag.subtotalMinor} count={bag.count} delivery={step >= 1 ? delivery : "Chosen next"} />
    </>
  );

  return (
    <div className="cm-checkout">
      <Steps step={step} onGo={go} />
      <div className="cm-layout">
        <div className="cm-layout__main">
          <details className="cm-disclosure">
            <summary>
              <span className="type-body text-text">Order summary</span>
              <span className="flex items-center gap-3">
                <span className="type-body tabular-nums text-text">{formatInr(step >= 1 ? total : bag.subtotalMinor)}</span>
                <ChevronDownIcon aria-hidden="true" />
              </span>
            </summary>
            <div className="cm-disclosure__body grid gap-4">
              {summaryBody}
              <TestModeBanner />
            </div>
          </details>

          {step === 0 && (
            <form noValidate onSubmit={next} className="cm-pane">
              <PaneHead
                headingRef={heading}
                title="Your details"
                intro={
                  <>
                    Checking out as a guest.{" "}
                    <TextLink href="/login?next=/checkout" plain>
                      Sign in
                    </TextLink>{" "}
                    to use a saved address.
                  </>
                }
              />
              {field("email", "Email", { type: "email", autoComplete: "email", inputMode: "email", hint: "Your Commission Letter and every update are sent here." })}
              <div className="cm-pair">
                {field("name", "Full name", { autoComplete: "name" })}
                {field("phone", "Phone", { type: "tel", autoComplete: "tel", inputMode: "tel", hint: "With country code. For the courier only." })}
              </div>
              <Actions>
                <Button type="submit" variant="primary" size="tall">
                  Continue to delivery
                </Button>
                <TextLink href="/bag">Return to your bag</TextLink>
              </Actions>
            </form>
          )}

          {step === 1 && (
            <form noValidate onSubmit={next} className="cm-pane">
              <PaneHead headingRef={heading} title="Delivery" intro="Every piece travels insured, door to door, and is signed for on arrival." />
              {field("line1", "Address", { autoComplete: "address-line1", hint: "House or flat number, building and street." })}
              {field("line2", "Area or landmark", { autoComplete: "address-line2", optional: true })}
              <div className="cm-pair cm-trio">
                {field("city", "City", { autoComplete: "address-level2" })}
                {field("state", "State", { autoComplete: "address-level1" })}
                {field("pin", "PIN code", { autoComplete: "postal-code", inputMode: "numeric" })}
              </div>
              <p className="type-small m-0 text-text-muted">
                Country: India. For delivery elsewhere,{" "}
                <TextLink href="/contact" plain>
                  write to the house
                </TextLink>
                .
              </p>
              <div className="cm-gift">
                <Checkbox
                  id="co-gift"
                  name="gift"
                  checked={d.gift}
                  onChange={(e) => setGift(e.target.checked)}
                  aria-controls="co-gift-details"
                  label="This is a gift"
                  hint="The piece goes to the address above, to the person you name, with a card from you if you wish."
                />
                {d.gift ? (
                  <fieldset id="co-gift-details" className="cm-gift__details">
                    <legend className="field-label mb-3">The gift</legend>
                    <div className="cm-pair">
                      {field("giftName", "Recipient name", { autoComplete: "off", hint: "The courier asks for this person at the door." })}
                      {field("giftPhone", "Recipient phone", { type: "tel", autoComplete: "off", inputMode: "tel", hint: "With country code. For the courier only." })}
                    </div>
                    <Field
                      id="co-giftMessage"
                      label="Card message"
                      optional
                      error={errors.giftMessage}
                      hint={`Handwritten on the house's card. ${GIFT_MESSAGE_MAX - d.giftMessage.length} of ${GIFT_MESSAGE_MAX} characters left.`}
                    >
                      <Textarea name="giftMessage" rows={4} maxLength={GIFT_MESSAGE_MAX} value={d.giftMessage} onChange={(e) => set("giftMessage", e.target.value)} />
                    </Field>
                    {field("giftNeededBy", "Needed by", { type: "date", autoComplete: "off", optional: true, min: todayIso(), hint: "If the gift is for a date, the house confirms whether it can arrive in time." })}
                  </fieldset>
                ) : null}
              </div>
              <fieldset className="cm-options">
                <legend className="field-label mb-3">Delivery</legend>
                {(Object.keys(DELIVERY) as DeliveryKey[]).map((k) => (
                  <label key={k} className="cm-option">
                    <input type="radio" name="ship" value={k} checked={ship === k} onChange={() => setShip(k)} />
                    <span>
                      <span className="type-body block text-text">{DELIVERY[k].label}</span>
                      <span className="type-small block text-text-muted">{DELIVERY[k].detail}</span>
                    </span>
                    <span className="cm-option__price type-body">{DELIVERY[k].minor ? formatInr(DELIVERY[k].minor) : "Complimentary"}</span>
                  </label>
                ))}
              </fieldset>
              <Actions onBack={() => go(0)} backLabel="Back to details">
                <Button type="submit" variant="primary" size="tall">
                  Review your commission
                </Button>
              </Actions>
            </form>
          )}

          {step === 2 && (
            <form noValidate onSubmit={next} className="cm-pane">
              <PaneHead headingRef={heading} title="Review" intro="Please check each detail. Nothing is sent until you place your request." />
              <dl className="cm-review type-body">
                <div>
                  <dt className="type-small">Contact</dt>
                  <dd>
                    {d.name}
                    <span className="block break-all">{d.email}</span>
                    <span className="block">{d.phone}</span>
                  </dd>
                  <Button variant="text" className="cm-review__edit type-small" onClick={() => go(0)}>
                    Edit<span className="sr-only"> contact details</span>
                  </Button>
                </div>
                <div>
                  <dt className="type-small">Deliver to</dt>
                  <dd>
                    {addressLines(d).map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </dd>
                  <Button variant="text" className="cm-review__edit type-small" onClick={() => go(1)}>
                    Edit<span className="sr-only"> delivery address</span>
                  </Button>
                </div>
                <div>
                  <dt className="type-small">Gift</dt>
                  <dd>
                    {d.gift ? (
                      <>
                        For {d.giftName}
                        <span className="block">{d.giftPhone}</span>
                        <span className="type-small block text-text-muted">
                          {d.giftNeededBy ? `Needed by ${formatNeededBy(d.giftNeededBy)}` : "No date given"}
                        </span>
                        <span className="type-small block whitespace-pre-line text-text-muted">
                          {d.giftMessage.trim() ? `Card: “${d.giftMessage.trim()}”` : "No card message"}
                        </span>
                      </>
                    ) : (
                      "Not a gift"
                    )}
                  </dd>
                  <Button variant="text" className="cm-review__edit type-small" onClick={() => go(1)}>
                    Edit<span className="sr-only"> gift details</span>
                  </Button>
                </div>
                <div>
                  <dt className="type-small">Delivery</dt>
                  <dd>
                    {delivery.label} · {delivery.minor ? formatInr(delivery.minor) : "Complimentary"}
                    <span className="type-small block text-text-muted">{delivery.detail}</span>
                  </dd>
                  <Button variant="text" className="cm-review__edit type-small" onClick={() => go(1)}>
                    Edit<span className="sr-only"> delivery method</span>
                  </Button>
                </div>
                <div>
                  <dt className="type-small">Pieces</dt>
                  <dd>
                    {bag.lines.map((l) => (
                      <span key={l.slug} className="block">
                        {l.title}
                        {l.qty > 1 ? <span className="tabular-nums"> × {l.qty}</span> : null}
                      </span>
                    ))}
                  </dd>
                  <TextLink href="/bag" plain className="cm-review__edit type-small">
                    Edit<span className="sr-only"> pieces in your bag</span>
                  </TextLink>
                </div>
              </dl>
              <Actions onBack={() => go(1)} backLabel="Back to delivery">
                <Button type="submit" variant="primary" size="tall">
                  Continue to payment
                </Button>
              </Actions>
            </form>
          )}

          {step === 3 && (
            <form noValidate onSubmit={place} className="cm-pane">
              <PaneHead headingRef={heading} title="Payment" />
              <div className="cm-notice">
                <p className="type-label m-0 text-text">Test mode</p>
                <p className="type-body m-0">
                  No card details are collected and no payment will be taken. Placing your request sends it to
                  the house, and a member of the house writes to you to confirm it.
                </p>
              </div>
              <div id="co-terms" tabIndex={-1} className="outline-none">
                <Checkbox
                  checked={agreed}
                  onChange={(e) => {
                    setAgreed(e.target.checked);
                    if (e.target.checked) setErrors((p) => ({ ...p, terms: undefined }));
                  }}
                  invalid={!!errors.terms}
                  label={
                    <>
                      I have read the{" "}
                      <NextLink href="/legal/terms" prefetch={false} className="link" target="_blank" rel="noopener">
                        terms of sale
                      </NextLink>{" "}
                      and the{" "}
                      <NextLink href="/legal/returns-and-cancellations" prefetch={false} className="link" target="_blank" rel="noopener">
                        returns and cancellations policy
                      </NextLink>
                      .
                    </>
                  }
                />
                {errors.terms ? (
                  <p className="field-error mt-1" role="alert">
                    {errors.terms}
                  </p>
                ) : null}
              </div>
              <div ref={errorBox} tabIndex={-1} aria-live="assertive" className="outline-none empty:hidden">
                {sendError ? (
                  <div className="cm-error" role="alert">
                    <p className="type-body m-0 font-medium">Your request has not reached the house yet.</p>
                    <p className="type-small m-0">{sendError} Your bag and details are kept.</p>
                  </div>
                ) : null}
              </div>
              <Actions onBack={() => go(2)} backLabel="Back to review">
                <Button type="submit" variant="primary" size="tall" pending={sending} pendingLabel="Sending to the house…">
                  {`Place commission request · ${formatInr(total)}`}
                </Button>
              </Actions>
            </form>
          )}
        </div>

        <aside className="cm-layout__aside" data-collapse="mobile">
          <SummarySheet title="Order summary" headingId="checkout-summary">
            {summaryBody}
            <Assurances />
            <TestModeBanner />
          </SummarySheet>
        </aside>
      </div>
    </div>
  );
}
