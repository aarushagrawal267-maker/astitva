import type { ReactNode } from "react";

/**
 * /account/* frame (§5B.11). Each page renders <AccountPage> (components/account/account-page.tsx):
 * the PageHeader, then the text rail on desktop beside the content. On mobile there is no rail and no
 * sticky tab bar; /account itself is the menu. FRONTEND-ONLY MODE: no session guard; the area shows a
 * demonstration customer.
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
