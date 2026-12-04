import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountPage, ACCOUNT_CRUMB } from "@/components/account/account-page";
import { DEMO_ORDERS, formatDate, formatInr } from "@/components/account/demo-data";
import { MakingJournal } from "@/components/account/making-journal";
import { Section, SectionHeading, TextLink } from "@/components/system";
import { getCraft, getPiece } from "@/content";

type Params = Promise<{ orderId: string }>;

export function generateStaticParams() {
  return DEMO_ORDERS.map((o) => ({ orderId: o.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { orderId } = await params;
  const order = DEMO_ORDERS.find((o) => o.id === orderId);
  return { title: order ? order.pieceTitle : "Order" };
}

/** Order detail with the Making Journal (§3.24, §3.24.1). */
export default async function OrderPage({ params }: { params: Params }) {
  const { orderId } = await params;
  const order = DEMO_ORDERS.find((o) => o.id === orderId);
  if (!order) notFound();
  const piece = getPiece(order.pieceSlug);
  const craft = piece ? getCraft(piece.craftSlug) : null;
  return (
    <AccountPage
      breadcrumb={[ACCOUNT_CRUMB, { label: "Your pieces", href: "/account/orders" }]}
      title={order.pieceTitle}
      standfirst={order.statusLine}
    >
      <Section contained={false} aria-label="Order">
        <dl className="grid grid-cols-2 gap-6 border-t border-line pt-8 lg:grid-cols-4">
          {[
            ["Order", order.reference],
            ["Ordered", formatDate(order.placedOn)],
            ["Craft", order.craft],
            ["Total", formatInr(order.total)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="type-label text-text-muted">{k}</dt>
              <dd className="mt-1 type-body">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section
        contained={false}
        aria-labelledby="journal-heading"
        heading={{
          id: "journal-heading",
          title: "Making journal",
          intro: `Kept by the workshop: ${order.maker} (${order.makerDistrict}).${order.estimate ? ` ${order.estimate}.` : ""}`,
        }}
      >
        <MakingJournal
          entries={order.journal}
          plate={{ src: piece?.images.hero, fallbackSrc: craft?.image, alt: `${order.pieceTitle}, demonstration render` }}
        />
      </Section>
      {order.certificateId ? (
        <Section contained={false} aria-labelledby="cert-heading" heading={{ id: "cert-heading", title: "Certificate" }}>
          <TextLink href={`/account/certificates/${order.certificateId}`}>View the certificate</TextLink>
        </Section>
      ) : null}
      <Section contained={false}>
        <p className="type-small text-text-muted">
          A question about it? Write to the house; your maker reads every note.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
          <TextLink href={`/piece/${order.pieceSlug}`}>See the piece</TextLink>
          <TextLink href="/contact">Write to the house</TextLink>
        </div>
      </Section>
    </AccountPage>
  );
}
