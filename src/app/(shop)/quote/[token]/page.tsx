import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section } from "@/components/system";
import { formatInr } from "@/components/commerce/format";
import { TestModeBanner } from "@/components/commerce/test-mode-banner";

export const metadata: Metadata = { title: "Your bespoke quote", robots: { index: false } };

type Params = Promise<{ token: string }>;

/**
 * The demonstration quote link is prerendered (the static export has only this one); a server build
 * still answers any other token at request time.
 */
export function generateStaticParams() {
  return [{ token: "DEMO-0001" }];
}

/** The quote reference is the only per-request value, so it streams in; the rest is the static shell. */
async function QuoteReference({ params }: { params: Params }) {
  const { token } = await params;
  return <>Quote {token.slice(0, 12)}</>;
}

const ROWS: [string, string][] = [
  ["Piece", "Hand-painted Pattachitra scroll, 120 × 60 cm"],
  ["Lead time", "10–12 weeks"],
  ["Price (incl. GST)", formatInr(6_500_000)],
  ["Valid until", "14 days from issue"],
];

export default function QuotePage({ params }: { params: Params }) {
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Bespoke commissions", href: "/bespoke" }]}
        label={
          <Suspense fallback={<>Quote</>}>
            <QuoteReference params={params} />
          </Suspense>
        }
        title="Your bespoke quote"
      />
      <Section>
        <div className="grid max-w-2xl gap-8">
          <dl className="grid gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-2">
            {ROWS.map(([k, v]) => (
              <div key={k}>
                <dt className="type-label text-text-muted">{k}</dt>
                <dd className="mt-1 type-body tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="type-body">This is a demonstration quote. Accepting quotes opens when payments go live.</p>
          <TestModeBanner />
        </div>
      </Section>
    </>
  );
}
