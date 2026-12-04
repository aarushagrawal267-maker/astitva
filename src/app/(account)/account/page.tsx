import type { Metadata } from "next";
import { AccountMobileMenu } from "@/components/account/account-mobile-menu";
import { DEMO_COMMISSIONS, DEMO_CUSTOMER, DEMO_ORDERS } from "@/components/account/demo-data";
import { DemoBadge } from "@/components/ui/demo-badge";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = { title: "Your account" };

/** /account overview (§3.22, §5B.11): the name, the one fact, what needs a decision, the pieces. */
export default function AccountOverviewPage() {
  const inMaking = DEMO_ORDERS.find((o) => o.status === "in-making");
  const commission = DEMO_COMMISSIONS[0];
  return (
    <div className="grid gap-16" data-testid="account-overview">
      <header>
        <h1 className="type-h1 text-ink" translate="no">
          {DEMO_CUSTOMER.name} <DemoBadge className="align-middle" />
        </h1>
        <p className="mt-6 type-body-l">
          {inMaking ? "One piece is on the loom for you." : "Nothing is on the bench yet."}
        </p>
        <p className="mt-2 type-small text-text-muted">
          Signed in as <span translate="no" data-testid="account-email">{DEMO_CUSTOMER.email}</span> · with the house
          since {DEMO_CUSTOMER.memberSince}
        </p>
      </header>

      {inMaking ? (
        <section aria-labelledby="bench-heading" className="grid gap-4 border-t border-line pt-8">
          <h2 id="bench-heading" className="type-h3">
            On the bench
          </h2>
          <p className="type-card-title text-ink">{inMaking.pieceTitle}</p>
          <p className="type-body">{inMaking.statusLine}.</p>
          <p className="type-small text-text-muted">{inMaking.estimate}</p>
          <Link href={`/account/orders/${inMaking.id}`} variant="standalone" className="justify-self-start">
            Open the making journal
          </Link>
        </section>
      ) : null}

      {commission ? (
        <section aria-labelledby="bespoke-heading" className="grid gap-4 border-t border-line pt-8">
          <h2 id="bespoke-heading" className="type-h3">
            Bespoke
          </h2>
          <p className="type-body">
            {commission.title}: {commission.status.toLowerCase()}.
          </p>
          <Link href="/account/commissions" variant="standalone" className="justify-self-start">
            See the conversation
          </Link>
        </section>
      ) : null}

      <AccountMobileMenu />
    </div>
  );
}
