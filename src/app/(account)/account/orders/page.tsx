import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_ORDERS, formatDate, formatInr } from "@/components/account/demo-data";
import { RecordList } from "@/components/account/record-list";
import { Section, TextLink } from "@/components/system";
import { getCraft, getPiece } from "@/content";

export const metadata: Metadata = { title: "Your pieces" };

export default function OrdersPage() {
  const records = DEMO_ORDERS.map((order) => {
    const piece = getPiece(order.pieceSlug);
    const craft = piece ? getCraft(piece.craftSlug) : null;
    return {
      id: order.id,
      href: `/account/orders/${order.id}`,
      title: order.pieceTitle,
      label: (
        <>
          {order.status === "in-making" ? "In the making" : "Delivered"} · ordered{" "}
          {formatDate(order.placedOn)}
        </>
      ),
      detail: (
        <>
          <p>{order.statusLine}.</p>
          <p className="type-small text-text-muted">
            {order.craft} · <span translate="no">{order.reference}</span>
          </p>
        </>
      ),
      aside: <p className="type-numerals type-body text-text">{formatInr(order.total)}</p>,
      image: { src: piece?.images.hero, fallbackSrc: craft?.image, alt: order.pieceTitle },
    };
  });
  return (
    <AccountPage
      title="Your pieces"
      standfirst="Every piece you have ordered, and the journal of its making."
    >
      <Section contained={false}>
        <RecordList records={records} label="Your pieces" testId="orders-list" />
      </Section>
      <Section contained={false}>
        <p className="type-small text-text-muted">
          Ordered as a guest? Your order reference and email find it.
        </p>
        <TextLink href="/track" className="mt-3">
          Track an order
        </TextLink>
      </Section>
    </AccountPage>
  );
}
