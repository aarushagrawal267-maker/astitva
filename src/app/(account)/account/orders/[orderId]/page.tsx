import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEMO_ORDERS, formatDate, formatInr } from "@/components/account/demo-data";
import { MakingJournal } from "@/components/account/making-journal";
import { AccountPageHeader } from "@/components/account/preview";
import { Link } from "@/components/ui/link";
import { TextLink } from "@/components/system";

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
  return (
    <div className="grid gap-16">
      <nav aria-label="Breadcrumb">
        <TextLink href="/account/orders">
          Your pieces
        </TextLink>
      </nav>
      <AccountPageHeader title={order.pieceTitle} lede={order.statusLine} />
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
      <section aria-labelledby="journal-heading" className="grid gap-8">
        <div className="grid gap-2">
          <h2 id="journal-heading" className="type-h2">
            Making journal
          </h2>
          <p className="max-w-[56ch] type-body text-text-muted">
            Kept by the workshop: {order.maker} ({order.makerDistrict}).
            {order.estimate ? ` ${order.estimate}.` : ""}
          </p>
        </div>
        <MakingJournal entries={order.journal} />
      </section>
      {order.certificateId ? (
        <section aria-labelledby="cert-heading" className="grid gap-3 border-t border-line pt-8">
          <h2 id="cert-heading" className="type-h3">
            Certificate
          </h2>
          <TextLink href={`/account/certificates/${order.certificateId}`} className="justify-self-start">
            View the certificate
          </TextLink>
        </section>
      ) : null}
      <p className="type-small text-text-muted">
        <Link href={`/piece/${order.pieceSlug}`}>See the piece</Link>. A question about it? <Link href="/contact">Write to the house</Link>; your maker reads every note.
      </p>
    </div>
  );
}
