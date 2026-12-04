import type { Metadata } from "next";
import { AccountMobileMenu } from "@/components/account/account-mobile-menu";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_COMMISSIONS, DEMO_CUSTOMER, DEMO_ORDERS } from "@/components/account/demo-data";
import { Section, TextLink } from "@/components/system";

export const metadata: Metadata = { title: "Your account" };

/** /account overview (§3.22, §5B.11): the name, the one fact, what needs a decision, the pieces. */
export default function AccountOverviewPage() {
  const inMaking = DEMO_ORDERS.find((o) => o.status === "in-making");
  const commission = DEMO_COMMISSIONS[0];
  return (
    <AccountPage
      breadcrumb={[]}
      title={<span translate="no">{DEMO_CUSTOMER.name}</span>}
      standfirst={inMaking ? "One piece is being made for you." : "Nothing is on the bench yet."}
    >
      <Section contained={false} data-testid="account-overview">
        <p className="type-small text-text-muted">
          Signed in as <span translate="no" data-testid="account-email">{DEMO_CUSTOMER.email}</span> · with the house
          since {DEMO_CUSTOMER.memberSince}
        </p>
      </Section>

      {inMaking ? (
        <Section contained={false} aria-labelledby="bench-heading" heading={{ id: "bench-heading", title: "On the bench" }}>
          <div className="grid gap-3 border-t border-line pt-6">
            <p className="type-card-title text-ink">{inMaking.pieceTitle}</p>
            <p className="type-body">{inMaking.statusLine}.</p>
            <p className="type-small text-text-muted">{inMaking.estimate}</p>
            <TextLink href={`/account/orders/${inMaking.id}`} className="justify-self-start">
              Open the making journal
            </TextLink>
          </div>
        </Section>
      ) : null}

      {commission ? (
        <Section contained={false} aria-labelledby="bespoke-heading" heading={{ id: "bespoke-heading", title: "Bespoke" }}>
          <div className="grid gap-3 border-t border-line pt-6">
            <p className="type-body">
              {commission.title}: {commission.status.toLowerCase()}.
            </p>
            <TextLink href="/account/commissions" className="justify-self-start">
              See the conversation
            </TextLink>
          </div>
        </Section>
      ) : null}

      <Section contained={false} className="lg:hidden">
        <AccountMobileMenu />
      </Section>
    </AccountPage>
  );
}
