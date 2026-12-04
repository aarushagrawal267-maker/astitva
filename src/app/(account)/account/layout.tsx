import type { ReactNode } from "react";
import { AccountRail } from "@/components/account/account-rail";
import { requireCustomer } from "@/components/account/session";

// Per-user and per-request (§6.2): the guard below reads the session cookie before anything renders,
// so a signed-out visitor receives a redirect, never a flash of the account frame.
export const instant = false;

/**
 * /account/* frame (§5B.11): a text rail on desktop, the content beside it. On mobile there is no rail
 * and no sticky tab bar; /account itself is the menu.
 */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  await requireCustomer();
  return (
    <div className="container-content py-12 lg:py-20">
      <div className="grid gap-y-12 lg:grid-cols-12 lg:gap-x-gutter">
        <div className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-8">
            <AccountRail />
          </div>
        </div>
        <div className="min-w-0 lg:col-span-8 lg:col-start-5">{children}</div>
      </div>
    </div>
  );
}
