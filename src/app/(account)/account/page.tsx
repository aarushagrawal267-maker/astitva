import type { Metadata } from "next";
import { AccountMobileMenu } from "@/components/account/account-mobile-menu";
import { AccountPage } from "@/components/account/account-page";
import {
  DEMO_CERTIFICATES,
  DEMO_COMMISSIONS,
  DEMO_CUSTOMER,
  DEMO_ORDERS,
} from "@/components/account/demo-data";
import { PreviewBand } from "@/components/account/preview";
import { Plate, Section, TextLink } from "@/components/system";
import { getCraft, getPiece } from "@/content";

export const metadata: Metadata = { title: "Your account" };

/** /account overview (§3.22, §5B.11): the name, the one fact, what needs a decision, the pieces. */
export default function AccountOverviewPage() {
  const inMaking = DEMO_ORDERS.find((o) => o.status === "in-making");
  const piece = inMaking ? getPiece(inMaking.pieceSlug) : null;
  const craft = piece ? getCraft(piece.craftSlug) : null;
  const stagesDone = inMaking ? inMaking.journal.filter((e) => e.done).length : 0;
  const commission = DEMO_COMMISSIONS[0];
  const summary: [string, number][] = [
    ["Pieces ordered", DEMO_ORDERS.length],
    ["In the making", DEMO_ORDERS.filter((o) => o.status === "in-making").length],
    ["Certificates", DEMO_CERTIFICATES.length],
  ];
  return (
    <AccountPage
      breadcrumb={[]}
      title={<span translate="no">{DEMO_CUSTOMER.name}</span>}
      standfirst={inMaking ? "One piece is being made for you." : "Nothing is on the bench yet."}
    >
      <Section contained={false} data-testid="account-overview" aria-label="Your account at a glance">
        <div className="grid gap-1">
          <p className="type-small text-text-muted">
            Signed in as{" "}
            <span translate="no" data-testid="account-email">
              {DEMO_CUSTOMER.email}
            </span>{" "}
            · with the house since {DEMO_CUSTOMER.memberSince}
          </p>
          <PreviewBand />
        </div>
        <dl className="mt-8 grid grid-cols-3 border-y border-line">
          {summary.map(([label, value], i) => (
            <div key={label} className={i > 0 ? "border-l border-line py-5 pl-5 sm:pl-8" : "py-5 pr-5"}>
              <dt className="type-small text-text-muted">{label}</dt>
              <dd className="mt-1 type-h3 type-numerals text-text">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {inMaking ? (
        <Section contained={false} aria-labelledby="bench-heading">
          <div className="grid gap-6 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:gap-10">
            <div className="max-w-[11rem]">
              <Plate
                src={piece?.images.hero}
                fallbackSrc={craft?.image}
                alt={inMaking.pieceTitle}
                aspect="4:5"
              />
            </div>
            <div className="grid content-start justify-items-start gap-3">
              <p className="type-label text-text-muted">On the bench</p>
              <h2 id="bench-heading" className="type-h3 text-text">
                {inMaking.pieceTitle}
              </h2>
              <p className="type-body">{inMaking.statusLine}.</p>
              <p className="type-small text-text-muted">
                Stage <span className="type-numerals">{stagesDone}</span> of{" "}
                <span className="type-numerals">{inMaking.journal.length}</span>
                {inMaking.estimate ? ` · ${inMaking.estimate}` : ""}
              </p>
              <TextLink href={`/account/orders/${inMaking.id}`} className="mt-2">
                Open the making journal
              </TextLink>
            </div>
          </div>
        </Section>
      ) : null}

      {commission ? (
        <Section contained={false} aria-labelledby="bespoke-heading">
          <div className="grid justify-items-start gap-3">
            <p className="type-label text-text-muted">Bespoke</p>
            <h2 id="bespoke-heading" className="max-w-[28ch] type-h3 text-text">
              {commission.title}
            </h2>
            <p className="type-body">{commission.status}.</p>
            <TextLink href="/account/commissions" className="mt-2">
              See the conversation
            </TextLink>
          </div>
        </Section>
      ) : null}

      <Section contained={false} className="lg:hidden" aria-label="Your account">
        <AccountMobileMenu />
      </Section>
    </AccountPage>
  );
}
