import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/system";
import { BagView } from "@/components/commerce/bag-view";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function BagPage() {
  return (
    <>
      <PageHeader title="Your bag" standfirst="Each piece is made by a named maker, signed and numbered, and travels insured to your door." />
      <Section>
        <BagView />
      </Section>
    </>
  );
}
