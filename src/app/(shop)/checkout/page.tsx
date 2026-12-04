import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/commerce/checkout-flow";
import { TestModeBanner } from "@/components/commerce/test-mode-banner";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <>
      <TestModeBanner />
      <div className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="mb-10 font-serif text-h1 text-ink">Checkout</h1>
        <CheckoutFlow />
      </div>
    </>
  );
}
