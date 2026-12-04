import type { ReactNode } from "react";
import { SiteChrome } from "@/components/layout/site-chrome";

/** (shop): bag, checkout, quote and tracking use the same header and footer as the rest of the house. */
export default function ShopLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <SiteChrome>{children}</SiteChrome>;
}
