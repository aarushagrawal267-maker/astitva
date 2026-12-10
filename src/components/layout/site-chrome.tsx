/**
 * The one frame every public page sits in (RESTRUCTURE_PLAN §1–§3): skip link, the header with the
 * preview line under it, main, the footer, cookie consent and the route effects. Used by the (site),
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
      <SiteHeader items={nav.primary} mobileSecondary={nav.mobileSecondary} />
      <main id="main" tabIndex={-1} className={mainClassName}>
        {children}
      </main>
      <SiteFooter columns={nav.footer} customerCare={nav.customerCare} />
      <ConsentPanel />
      <Suspense fallback={null}>
        <RouteEffects />
      </Suspense>
    </>
  );
}
