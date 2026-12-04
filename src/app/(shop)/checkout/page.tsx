import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/system";
import { CheckoutFlow } from "@/components/commerce/checkout-flow";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

/** PageHeader, then the four checkout steps directly under it (CheckoutFlow renders them first). */
export default function CheckoutPage() {
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Your bag", href: "/bag" }]}
        title="Checkout"
        standfirst="Four short steps. The house confirms every commission in writing before your maker begins."
      />
      <Section>
        <CheckoutFlow />
      </Section>
    </>
  );
}
