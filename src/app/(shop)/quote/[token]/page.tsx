import type { Metadata } from "next";
import { formatInr } from "@/components/commerce/format";
import { TestModeBanner } from "@/components/commerce/test-mode-banner";

export const metadata: Metadata = { title: "Your bespoke quote", robots: { index: false } };

export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <>
      <TestModeBanner />
      <div className="mx-auto max-w-2xl px-4 py-10">
        <p className="mb-2 text-sm"><span className="border px-1 text-xs uppercase">Demo</span> Quote {token.slice(0, 12)}</p>
        <h1 className="mb-4 text-3xl">Your bespoke quote</h1>
        <dl className="grid grid-cols-2 gap-2 border p-5">
          <dt>Piece</dt><dd>Hand-painted Pattachitra scroll, 120 × 60 cm</dd>
          <dt>Lead time</dt><dd>10–12 weeks</dd>
          <dt>Price (incl. GST)</dt><dd className="tabular-nums">{formatInr(6_500_000)}</dd>
          <dt>Valid until</dt><dd>14 days from issue</dd>
        </dl>
        <p className="mt-6 text-sm">This is a demonstration quote. Accepting quotes opens when payments go live.</p>
      </div>
    </>
  );
}
