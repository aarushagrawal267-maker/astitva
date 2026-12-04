import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_ORDERS, formatDate, formatInr } from "@/components/account/demo-data";
import { Section } from "@/components/system";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = { title: "Your pieces" };

export default function OrdersPage() {
  return (
    <AccountPage title="Your pieces" standfirst="Every piece you have ordered, and the journal of its making.">
      <Section contained={false}>
        <ul className="grid border-t border-line" data-testid="orders-list">
          {DEMO_ORDERS.map((order) => (
            <li key={order.id} className="grid gap-2 border-b border-line py-8 sm:grid-cols-[1fr_auto] sm:gap-x-8">
              <div className="grid gap-2">
                <p className="type-label text-text-muted">
                  {order.reference} · ordered {formatDate(order.placedOn)}
                </p>
                <h2 className="type-card-title text-ink">
                  <Link href={`/account/orders/${order.id}`} variant="plain">
                    {order.pieceTitle}
                  </Link>
                </h2>
                <p className="type-body">{order.statusLine}</p>
              </div>
              <p className="type-numerals type-body sm:text-right">{formatInr(order.total)}</p>
            </li>
          ))}
        </ul>
      </Section>
    </AccountPage>
  );
}
