import { Suspense, type ReactNode } from "react";
import { SkipLink } from "@/components/ui/skip-link";
import { ConsentPanel } from "@/components/layout/consent-panel";
import { RouteEffects } from "@/components/layout/route-effects";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { contentNavigation } from "@/components/layout/content-nav";
import "@/components/layout/shell.css";

/**
 * (site) frame (§6.1): skip link, header (states A–D), main, the teak colophon footer, consent.
 * Navigation data: defaults until the navigation module supplies curated data (§4.2).
 */
export default function SiteLayout({ children }: Readonly<{ children: ReactNode }>) {
  const nav = contentNavigation({ viewingRoomOpen: true });
  return (
    <>
      <SkipLink />
      <SiteHeader items={nav.primary} mobileSecondary={nav.mobileSecondary} />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter columns={nav.footer} seller={nav.seller} />
      <ConsentPanel />
      <Suspense fallback={null}>
        <RouteEffects />
      </Suspense>
    </>
  );
}
