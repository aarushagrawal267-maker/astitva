import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/system";
import { TrackForm, DEMO_ORDER_REF } from "@/components/commerce/track-form";

export const metadata: Metadata = { title: "Track a commission", robots: { index: false } };

export default function TrackPage() {
  return (
    <>
      <PageHeader
        title="Track a commission"
        standfirst={
          <>
            Enter the reference from your Commission Letter. Try <code>{DEMO_ORDER_REF}</code> to see a demo order.
          </>
        }
      />
      <Section>
        <TrackForm />
      </Section>
    </>
  );
}
