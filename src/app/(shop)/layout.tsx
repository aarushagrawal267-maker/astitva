import type { ReactNode } from "react";
import { SiteChrome } from "@/components/layout/site-chrome";

/** (shop): bag, quote and tracking use the same header and footer as the rest of the house. Checkout has its own reduced shell in (checkout). */
export default function ShopLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <SiteChrome>{children}</SiteChrome>;
}
