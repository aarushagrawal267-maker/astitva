import type { Metadata } from "next";
import { DEMO_COMMISSIONS, formatDate, formatInr } from "@/components/account/demo-data";
import { AccountPageHeader } from "@/components/account/preview";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = { title: "Bespoke" };

export default function CommissionsPage() {
  return (
    <div className="grid gap-12">
      <AccountPageHeader title="Bespoke" lede="Pieces made to your request: the conversation, the quote and its two payments." />
      {DEMO_COMMISSIONS.map((c) => (
        <article key={c.id} className="grid gap-6 border-t border-line pt-8" aria-labelledby={`${c.id}-h`}>
          <div className="grid gap-1">
            <p className="type-label text-text-muted">Opened {formatDate(c.openedOn)}</p>
            <h2 id={`${c.id}-h`} className="type-h3 text-ink">
              {c.title}
            </h2>
            <p className="type-body">{c.status}</p>
          </div>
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
        </article>
      ))}
      <p className="type-small text-text-muted">
        Something else in mind? <Link href="/bespoke">Begin a bespoke request</Link>.
      </p>
    </div>
  );
}
