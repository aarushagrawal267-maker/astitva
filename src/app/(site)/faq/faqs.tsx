import type { ReactNode } from "react";
import NextLink from "next/link";

/**
 * Questions and answers, grouped by topic. Shared by /faq and the "Before you write" band on
 * /contact. Every answer states only what the rest of the site already says; anything still with
 * counsel says so plainly.
 */

export interface Faq {
  id: string;
  question: string;
  answer: ReactNode;
}

export interface FaqGroup {
  id: string;
  title: string;
  items: readonly Faq[];
}

function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <NextLink href={href} prefetch={false}>
      {children}
    </NextLink>
  );
}

export const FAQ_GROUPS: readonly FaqGroup[] = [
  {
    id: "orders",
    title: "Orders and making",
    items: [
      {
        id: "lead-times",
        question: "Why do pieces take weeks?",
        answer: (
          <>
            <p>
              Most work is made to order, by hand, by one maker or one workshop. The lead time on each piece
              is set by its maker, not by the house, and is shown as a range on the piece page.
            </p>
            <p>We would rather give you an honest window than a quick one.</p>
          </>
        ),
      },
      {
        id: "follow-making",
        question: "Can I follow the making?",
        answer: (
          <p>
            Yes. Your making journal carries photographs and notes from the bench as your maker reaches each
            stage. You can choose how often we write in your email preferences.
          </p>
        ),
      },
      {
        id: "differences",
        question: "Will my piece look exactly like the photographs?",
        answer: (
          <p>
            Close, but not identical. A handmade piece varies a little in colour, texture and size, and those
            differences are part of it. Where an image is a render rather than a photograph, it is labelled as
            one.
          </p>
        ),
      },
      {
        id: "prices",
        question: "Which currency are prices in?",
        answer: <p>Prices are in Indian rupees and include applicable taxes unless stated.</p>,
      },
    ],
  },
  {
    id: "delivery",
    title: "Delivery",
    items: [
      {
        id: "international",
        question: "Do you deliver outside India?",
        answer: (
          <p>
            Delivery is across India today; worldwide delivery opens soon. Until then, if a piece must reach
            another country, ask the house and we will tell you plainly what is possible. This page and the
            terms of sale will say when it opens.
          </p>
        ),
      },
      {
        id: "packing",
        question: "How does a piece arrive?",
        answer: (
          <p>
            Every piece is checked at the studio and sent with its certificate of provenance, a care card and
            the maker&rsquo;s signed tag. Gifts arrive in a teak box with a card in your words; see{" "}
            <A href="/gifting">Gifting</A>.
          </p>
        ),
      },
      {
        id: "track",
        question: "How do I track an order?",
        answer: (
          <p>
            Use the reference in your confirmation email on <A href="/track">Track an order</A>, or sign in to
            your account to see each stage of the making and delivery.
          </p>
        ),
      },
    ],
  },
  {
    id: "returns",
    title: "Returns and cancellations",
    items: [
      {
        id: "cancel",
        question: "Can I cancel an order?",
        answer: (
          <p>
            You can cancel a commission free of charge until the maker accepts it; we confirm acceptance by
            email. What applies after that is set out in{" "}
            <A href="/legal/returns-and-cancellations">Returns and cancellations</A>.
          </p>
        ),
      },
      {
        id: "return",
        question: "Can I return a piece?",
        answer: (
          <p>
            Return terms are being finalised with counsel and will appear in the legal pages once approved.
            Until then, write to client care and a person from the house will help.
          </p>
        ),
      },
    ],
  },
  {
    id: "authenticity",
    title: "Certificates and authenticity",
    items: [
      {
        id: "certificate",
        question: "How do I check a certificate?",
        answer: (
          <p>
            Enter the code printed on your certificate on <A href="/verify">Verify a piece</A>. It shows the
            piece, its maker and where it was made.
          </p>
        ),
      },
      {
        id: "what-makes",
        question: "What makes a piece ASTITVA?",
        answer: (
          <p>
            Every piece is signed, numbered, traceable to its maker and fairly paid for.{" "}
            <A href="/authenticity">Authenticity</A> explains how each of those is checked.
          </p>
        ),
      },
    ],
  },
  {
    id: "care",
    title: "Care",
    items: [
      {
        id: "care-guidance",
        question: "How do I look after my piece?",
        answer: (
          <p>
            Each piece comes with a care card for its craft. The same guidance, craft by craft, is in{" "}
            <A href="/care">Caring for your piece</A>.
          </p>
        ),
      },
    ],
  },
  {
    id: "services",
    title: "Commissions, gifting and trade",
    items: [
      {
        id: "commission",
        question: "Can I commission a piece that does not exist yet?",
        answer: (
          <p>
            Yes. Most commissions take eight to twenty weeks, with a deposit of forty per cent once the
            drawing is agreed. See <A href="/bespoke">Bespoke commissions</A>.
          </p>
        ),
      },
      {
        id: "gifts",
        question: "Can you help me choose a gift for a date?",
        answer: (
          <p>
            Yes. The planner on <A href="/gifting">Gifting</A> shows only the pieces that can arrive in time,
            and a person from the house can help you choose.
          </p>
        ),
      },
      {
        id: "trade",
        question: "Do you offer trade pricing?",
        answer: (
          <p>
            For interior designers, architects and hospitality, once a trade account is approved. Apply on{" "}
            <A href="/trade">Trade &amp; interiors</A>.
          </p>
        ),
      },
    ],
  },
];

/** The three questions most people ask before they write (shown on /contact). */
export const TOP_FAQ_IDS = ["lead-times", "international", "certificate"] as const;

export function findFaq(id: string): Faq | undefined {
  for (const g of FAQ_GROUPS) {
    const hit = g.items.find((f) => f.id === id);
    if (hit) return hit;
  }
  return undefined;
}
