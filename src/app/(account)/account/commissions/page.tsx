import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_COMMISSIONS, formatDate, formatInr } from "@/components/account/demo-data";
import { Section, SectionHeading, TextLink } from "@/components/system";

export const metadata: Metadata = { title: "Bespoke" };

export default function CommissionsPage() {
  return (
    <AccountPage
      title="Bespoke"
      standfirst="Pieces made to your request: the conversation, the quote and its two payments."
    >
      {DEMO_COMMISSIONS.map((c) => (
        <Section key={c.id} contained={false} aria-labelledby={`${c.id}-h`}>
          <div className="grid gap-8">
            <SectionHeading
              id={`${c.id}-h`}
              label={`Opened ${formatDate(c.openedOn)}`}
              title={c.title}
              as="h2"
              intro={`${c.status}.`}
              className="mb-0"
            />
            <dl className="grid border-y border-line sm:grid-cols-2">
              <div className="py-5 sm:pr-6">
                <dt className="type-label text-text-muted">Deposit</dt>
                <dd className="mt-1 type-body">
                  <span className="type-numerals">{formatInr(c.deposit)}</span> ·{" "}
                  {c.deposit.paid ? "received" : "due"}
                </dd>
              </div>
              <div className="border-t border-line py-5 sm:border-t-0 sm:border-l sm:pl-6">
                <dt className="type-label text-text-muted">Balance</dt>
                <dd className="mt-1 type-body">
                  <span className="type-numerals">{formatInr(c.balance)}</span> ·{" "}
                  {c.balance.due.toLowerCase()}
                </dd>
              </div>
            </dl>
            <figure className="grid gap-3">
              <figcaption className="type-label text-text-muted">The latest note</figcaption>
              <blockquote className="max-w-[56ch] border-l border-accent-line pl-5 type-body-l text-text">
                <p>{c.lastMessage}</p>
              </blockquote>
              <p className="pl-5 type-small text-text-muted">The house, on behalf of the painter</p>
            </figure>
          </div>
        </Section>
      ))}
      <Section contained={false}>
        <p className="max-w-[52ch] type-body">
          Something else in mind? Tell the house what you imagine; a maker will answer.
        </p>
        <div className="mt-4">
          <TextLink href="/bespoke">Begin a bespoke request</TextLink>
        </div>
      </Section>
    </AccountPage>
  );
}
