import type { Metadata } from "next";
import { TrackForm, DEMO_ORDER_REF } from "@/components/commerce/track-form";

export const metadata: Metadata = { title: "Track a commission", robots: { index: false } };

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-4 text-3xl">Track a commission</h1>
      <p className="mb-6">Enter the reference from your Commission Letter. Try <code>{DEMO_ORDER_REF}</code> to see a demo order.</p>
      <TrackForm />
    </div>
  );
}
