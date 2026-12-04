import type { ReactNode } from "react";
import { AccountRail } from "@/components/account/account-rail";
import { PreviewBand } from "@/components/account/preview";

/**
 * /account/* frame (§5B.11): a text rail on desktop, the content beside it. On mobile there is no rail
 * and no sticky tab bar; /account itself is the menu. FRONTEND-ONLY MODE: no session guard; the area
 * shows a demonstration customer under a preview band.
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-content py-12 lg:py-20">
      <PreviewBand />
      <div className="mt-10 grid gap-y-12 lg:grid-cols-12 lg:gap-x-gutter">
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
