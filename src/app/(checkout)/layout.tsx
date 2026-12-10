import type { ReactNode } from "react";
import { Suspense } from "react";
import { ConsentPanel } from "@/components/layout/consent-panel";
import { RouteEffects } from "@/components/layout/route-effects";
import { ShopFooter, ShopHeader } from "@/components/layout/shop-shell";
import { SkipLink } from "@/components/ui/skip-link";
import "@/components/layout/shell.css";

/**
 * (checkout): /checkout alone sits in the reduced shell (§6.1): wordmark, back to the bag, help and a
 * secure-checkout note, and the one-line footer, so nothing in the menu pulls a visitor out mid-payment.
 * The URL stays /checkout (the group name is not part of it). Bag, track and quote keep the full site
 * chrome in (shop).
 */
export default function CheckoutLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex min-h-svh flex-col">
      <SkipLink />
      {/* Straight after the skip link, as in the site chrome, so Accept and Reject come before the form. */}
      <ConsentPanel />
      <ShopHeader />
      <main id="main" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <ShopFooter />
      <Suspense fallback={null}>
        <RouteEffects />
      </Suspense>
    </div>
  );
}
