import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountFooter, AccountMasthead } from "@/components/account/account-chrome";
import { SkipLink } from "@/components/ui/skip-link";

// Every account and sign-in page is noindex (§2.5) and never cached per user (§6.2).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * (account) group (§6.1): /login, /register, /forgot-password, /reset-password, /confirm-email and
 * /account/*. Daylight, no smooth scroll, no Motion. This layout is static; the session guard lives in
 * account/layout.tsx and again in every data call.
 */
export default function AccountGroupLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col" data-light="daylight">
      <SkipLink />
      <AccountMasthead />
      <main id="main" className="flex-1">
        {children}
      </main>
      <AccountFooter />
    </div>
  );
}
