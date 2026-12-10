import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountPage, ACCOUNT_CRUMB } from "@/components/account/account-page";
import { DEMO_ORDERS, formatDate, formatInr } from "@/components/account/demo-data";
import { MakingJournal, type JournalPhoto } from "@/components/account/making-journal";
import { Plate, Section, TextLink } from "@/components/system";
import { getCraft, getPiece } from "@/content";
import { isDemoAsset } from "@/lib/asset";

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
  // Beside the stages: the craft's image and the piece's detail images, in turn, each captioned with
  // what it actually shows (a demonstration render, or the house's own photograph).
  const kind = (src: string) => (isDemoAsset(src) ? "Demonstration render" : "Photograph");
  const photos: JournalPhoto[] = [
    ...(craft?.image ? [{ src: craft.image, description: `${kind(craft.image)} of finished ${craft.name} work` }] : []),
    ...(piece?.images.details ?? []).map((src) => ({ src, description: `${kind(src)} of the finished piece, in detail` })),
  ];
  const facts: [string, string][] = [
    ["Order", order.reference],
    ["Ordered", formatDate(order.placedOn)],
    ["Craft", order.craft],
    ["Total", formatInr(order.total)],
  ];
  return (
    <AccountPage
      breadcrumb={[ACCOUNT_CRUMB, { label: "Your pieces", href: "/account/orders" }]}
      title={order.pieceTitle}
      standfirst={`${order.statusLine}.`}
    >
      <Section contained={false} aria-label="Order">
        <div className="grid gap-8 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:gap-10">
          <div className="max-w-[13rem]">
            <Plate
              src={piece?.images.hero}
              fallbackSrc={craft?.image}
              alt={order.pieceTitle}
              aspect="4:5"
              demo={isDemoAsset(piece?.images.hero ?? craft?.image)}
            />
          </div>
          <div className="grid content-start gap-8">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="type-label text-text-muted">{k}</dt>
                  <dd className={k === "Total" ? "mt-1 type-numerals type-body" : "mt-1 type-body"}>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="grid justify-items-start gap-3">
              {order.certificateId ? (
                <TextLink href={`/account/certificates/${order.certificateId}`}>
                  View the certificate
                </TextLink>
              ) : null}
              <TextLink href={`/piece/${order.pieceSlug}`}>See the piece</TextLink>
            </div>
          </div>
        </div>
      </Section>
      <Section
        contained={false}
        aria-labelledby="journal-heading"
        heading={{
          id: "journal-heading",
          label: "Kept by the workshop",
          title: "Making journal",
          intro: `Notes from ${order.makerName} in ${order.makerDistrict}, stage by stage.${order.estimate ? ` ${order.estimate}.` : ""}`,
        }}
      >
        <MakingJournal entries={order.journal} photos={photos} />
      </Section>
      <Section contained={false}>
        <p className="max-w-[52ch] type-body">
          A question about the piece? Write to the house; your maker reads every note.
        </p>
        <div className="mt-4">
          <TextLink href="/contact">Write to the house</TextLink>
        </div>
      </Section>
    </AccountPage>
  );
}
