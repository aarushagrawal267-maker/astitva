"use client";

import NextLink from "next/link";
import { useEffect, useRef } from "react";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import type { BagLine } from "./bag-store";
import { formatInr } from "./format";
import { DELIVERY, lineMeta, type DeliveryKey } from "./piece-meta";
import "./commerce.css";
import { REPLY_WINDOW } from "@/messages/en/shell";

export type CheckoutDetails = {
  email: string;
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pin: string;
  /** "This is a gift": the piece goes to someone else, with a card from the buyer. */
  gift: boolean;
  giftName: string;
  giftPhone: string;
  /** Written on the card that travels with the piece; at most GIFT_MESSAGE_MAX characters. */
  giftMessage: string;
  /** yyyy-mm-dd from the date input, or "". */
  giftNeededBy: string;
};

export const GIFT_MESSAGE_MAX = 300;

/** "2026-12-24" as "24 December 2026" (read as a local date, so it never shifts a day). */
export function formatNeededBy(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (!iso || Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export type PlacedCommission = {
  ref: string;
  placedAt: string;
  lines: BagLine[];
  subtotalMinor: number;
  ship: DeliveryKey;
  details: CheckoutDetails;
};

export function addressLines(d: CheckoutDetails): string[] {
  return [d.line1, d.line2, `${d.city}, ${d.state} ${d.pin}`, "India"].map((s) => s.trim()).filter(Boolean);
}

const NEXT_STEPS = [
  `A member of the house writes within ${REPLY_WINDOW.clientCare} to confirm your commission and answer any questions.`,
  "Your maker begins. We send a note, and photographs from the workshop, as the piece takes shape.",
  "Each piece is signed, numbered and issued its certificate of provenance.",
  "It travels insured to your door and is signed for on delivery.",
];

/** The confirmation: a letter from the house, on a paper sheet, with the commission set out as a ledger. */
export function CommissionLetter({ order }: { order: PlacedCommission }) {
  const wrap = useRef<HTMLDivElement>(null);
  const letter = useRef<HTMLElement>(null);
  const delivery = DELIVERY[order.ship];
  const count = order.lines.reduce((n, l) => n + l.qty, 0);
  const firstName = order.details.name.trim().split(/\s+/)[0] ?? "";
  const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(new Date(order.placedAt));

  useEffect(() => {
    wrap.current?.scrollIntoView({ block: "start" });
    letter.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div ref={wrap} className="cm-letter-wrap">
      <div className="cm-letter-status" role="status">
        <p className="cm-letter-status__line type-body m-0">
          <CheckIcon aria-hidden="true" />
          Your commission request has reached the house.
        </p>
        <p className="type-small m-0 text-text-muted">Test mode — no payment was taken.</p>
      </div>

      <article ref={letter} tabIndex={-1} aria-labelledby="letter-title" className="cm-letter">
        <header className="cm-letter__head">
          <span className="cm-letter__mark" aria-hidden="true">
            ASTITVA
          </span>
          <p className="type-small m-0 text-text-muted">{date}</p>
        </header>

        <div className="grid gap-2">
          <p className="type-label m-0 text-text-muted">
            Commission <span className="cm-letter__ref">{order.ref}</span>
          </p>
          <h2 id="letter-title" className="type-h2 m-0 text-text">
            A Commission Letter
          </h2>
        </div>

        <div className="cm-letter__body type-body-l">
          <p>Dear {firstName || "friend of the house"},</p>
          <p>
            Thank you. Your commission is now with the house. Each piece is made or finished by hand by its
            maker, and we will write to <span className="break-all">{order.details.email}</span> as it moves
            from the workshop to your door.
          </p>
        </div>

        <table className="cm-letter__table type-body">
          <caption className="type-label text-text-muted">
            {count} {count === 1 ? "piece" : "pieces"}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="type-small">Piece</th>
              <th scope="col" className="cm-num type-small">Qty</th>
              <th scope="col" className="cm-num type-small">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((l) => (
              <tr key={l.slug}>
                <th scope="row" className="font-normal">
                  <span className="block text-text">{l.title}</span>
                  <span className="type-small block text-text-muted">{lineMeta(l.slug).craft}</span>
                </th>
                <td className="cm-num">{l.qty}</td>
                <td className="cm-num">{formatInr(l.priceMinor * l.qty)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2} className="font-normal text-text-muted">Subtotal</th>
              <td className="cm-num">{formatInr(order.subtotalMinor)}</td>
            </tr>
            <tr>
              <th scope="row" colSpan={2} className="font-normal text-text-muted">{delivery.label} delivery</th>
              <td className="cm-num">{delivery.minor ? formatInr(delivery.minor) : "Complimentary"}</td>
            </tr>
            <tr>
              <th scope="row" colSpan={2} className="font-normal">
                Total <span className="type-small text-text-muted">incl. GST</span>
              </th>
              <td className="cm-num">{formatInr(order.subtotalMinor + delivery.minor)}</td>
            </tr>
          </tfoot>
        </table>

        <dl className="cm-letter__facts type-body">
          <div>
            <dt className="type-label text-text-muted">Deliver to</dt>
            <dd>
              {order.details.gift && order.details.giftName.trim() ? order.details.giftName : order.details.name}
              {addressLines(order.details).map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </dd>
          </div>
          <div>
            <dt className="type-label text-text-muted">Delivery</dt>
            <dd>
              {delivery.label}
              <span className="type-small block text-text-muted">{delivery.detail}</span>
            </dd>
          </div>
          {order.details.gift ? (
            <div>
              <dt className="type-label text-text-muted">A gift</dt>
              <dd>
                For {order.details.giftName}
                {order.details.giftNeededBy ? (
                  <span className="type-small block text-text-muted">Needed by {formatNeededBy(order.details.giftNeededBy)}</span>
                ) : null}
                {order.details.giftMessage.trim() ? (
                  <span className="type-small block whitespace-pre-line text-text-muted">Card: “{order.details.giftMessage.trim()}”</span>
                ) : null}
              </dd>
            </div>
          ) : null}
        </dl>

        <section aria-labelledby="letter-next" className="grid gap-4">
          <h3 id="letter-next" className="type-h4 m-0 text-text">
            What happens next
          </h3>
          <ol className="cm-letter__next type-body">
            {NEXT_STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>

        <p className="cm-letter__sign type-body-l m-0">
          <span>With gratitude,</span>
          <span className="text-text">The house of ASTITVA</span>
        </p>
      </article>

      <div className="cm-letter__foot">
        <Button asChild variant="primary">
          <NextLink href={`/track?ref=${encodeURIComponent(order.ref)}`} prefetch={false}>
            Track this commission
          </NextLink>
        </Button>
        <TextLink href="/collections/all">Return to all pieces</TextLink>
      </div>
    </div>
  );
}
