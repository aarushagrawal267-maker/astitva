import type { ReactNode } from "react";
import { SiteChrome } from "@/components/layout/site-chrome";

/** (site) frame: the one header, the preview line, main and the footer (RESTRUCTURE_PLAN §1–§3). */
export default function SiteLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <SiteChrome>{children}</SiteChrome>;
}
