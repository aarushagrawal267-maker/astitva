import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_COMMISSIONS, formatDate, formatInr } from "@/components/account/demo-data";
import { Section, SectionHeading, TextLink } from "@/components/system";

export const metadata: Metadata = { title: "Bespoke" };

export default function CommissionsPage() {
  return (
    <AccountPage title="Bespoke" standfirst="Pieces made to your request: the conversation, the quote and its two payments.">
      {DEMO_COMMISSIONS.map((c) => (
        <Section key={c.id} contained={false} aria-labelledby={`${c.id}-h`}>
          <div className="grid gap-6 border-t border-line pt-8">
            <SectionHeading id={`${c.id}-h`} label={`Opened ${formatDate(c.openedOn)}`} title={c.title} as="h2" intro={c.status} />
            <dl className="grid gap-6 sm:grid-cols-2">
              <div className="border-l border-line pl-4">
                <dt className="type-label text-text-muted">Deposit</dt>
                <dd className="mt-1 type-body">
                  {formatInr(c.deposit)} · {c.deposit.paid ? "received" : "due"}
                </dd>
              </div>
              <div className="border-l border-line pl-4">
                <dt className="type-label text-text-muted">Balance</dt>
                <dd className="mt-1 type-body">
                  {formatInr(c.balance)} · {c.balance.due.toLowerCase()}
                </dd>
              </div>
            </dl>
            <blockquote className="max-w-[56ch] border-l-2 border-wine pl-4 type-body">
              <p>{c.lastMessage}</p>
              <footer className="mt-2 type-small text-text-muted">The house, on behalf of the painter</footer>
            </blockquote>
          </div>
        </Section>
      ))}
      <Section contained={false}>
        <p className="type-small text-text-muted">Something else in mind?</p>
        <TextLink href="/bespoke" className="mt-2">
          Begin a bespoke request
        </TextLink>
      </Section>
    </AccountPage>
  );
}
