import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/system";
import { BagView } from "@/components/commerce/bag-view";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function BagPage() {
  return (
    <>
      <PageHeader title="Your bag" />
      <Section>
        <BagView />
      </Section>
    </>
  );
}
