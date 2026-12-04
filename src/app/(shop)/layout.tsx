import type { ReactNode } from "react";
import { SkipLink } from "@/components/ui/skip-link";
import { ShopFooter, ShopHeader } from "@/components/layout/shop-shell";
import "@/components/layout/shell.css";

/** (shop): reduced header, one-line footer, no motion and no promotional chrome (§6.1, §4.7.1). */
export default function ShopLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <SkipLink />
      <ShopHeader />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <ShopFooter />
    </>
  );
}
