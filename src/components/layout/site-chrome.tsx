/**
 * The one frame every public page sits in (RESTRUCTURE_PLAN §1–§3): skip link, cookie consent, the
 * header with the preview line under it, main, the footer and the route effects. Used by the (site),
 * (shop) and (account) layouts so every page has the same header and footer.
 */
import { Suspense, type ReactNode } from "react";
import { SkipLink } from "@/components/ui/skip-link";
import { ConsentPanel } from "./consent-panel";
import { contentNavigation } from "./content-nav";
import { RouteEffects } from "./route-effects";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import "./shell.css";

export function SiteChrome({ children, mainClassName }: { children: ReactNode; mainClassName?: string }) {
  const nav = contentNavigation();
  return (
    <>
      <SkipLink />
      {/* Straight after the skip link: the consent panel is fixed to the foot of the viewport, so being
          early in the DOM only puts Accept / Reject first in the Tab order (WCAG 2.4.3, 2.4.11). */}
      <ConsentPanel />
      <SiteHeader items={nav.primary} mobileSecondary={nav.mobileSecondary} />
      <main id="main" tabIndex={-1} className={mainClassName}>
        {children}
      </main>
      <SiteFooter columns={nav.footer} customerCare={nav.customerCare} />
      <Suspense fallback={null}>
        <RouteEffects />
      </Suspense>
    </>
  );
}
