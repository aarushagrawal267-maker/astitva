import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteChrome } from "@/components/layout/site-chrome";

// Every account and sign-in page is noindex (§2.5) and never cached per user (§6.2).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * (account) group (§6.1): /login, /register, /forgot-password, /reset-password, /confirm-email and
 * /account/*. Daylight, no smooth scroll, no Motion. This layout is static; the session guard lives in
 * account/layout.tsx and again in every data call. Same header and footer as the rest of the house.
 */
export default function AccountGroupLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col" data-light="daylight">
      <SiteChrome mainClassName="flex-1">{children}</SiteChrome>
    </div>
  );
}
