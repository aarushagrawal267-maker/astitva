import type { Metadata } from "next";
import { BagView } from "@/components/commerce/bag-view";
import { TestModeBanner } from "@/components/commerce/test-mode-banner";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function BagPage() {
  return (
    <>
      <TestModeBanner />
      <div className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="mb-10 font-serif text-h1 text-ink">Your bag</h1>
        <BagView />
      </div>
    </>
  );
}
