/**
 * The account page frame (RESTRUCTURE_PLAN §3–§4): the PageHeader, then one Section holding the text
 * rail (desktop only) beside the content column. Inside the column each block is a
 * <Section contained={false}>. On mobile there is no rail; /account itself is the menu (§5B.11).
 * FRONTEND-ONLY MODE: no session guard; a demonstration customer. The site chrome carries the preview
 * notice; the overview adds the one account-specific line (PreviewBand), so subpages carry none.
 */
import type { ReactNode } from "react";
import { PageHeader, Section, type Crumb } from "@/components/system";
import { AccountRail } from "./account-rail";
import "./account.css";

export const ACCOUNT_CRUMB: Crumb = { label: "Your account", href: "/account" };

export interface AccountPageProps {
  title: ReactNode;
  standfirst?: ReactNode;
  /** Ancestors; defaults to "Your account". Pass [] on the overview (a top-level page). */
  breadcrumb?: Crumb[];
  children: ReactNode;
}

export function AccountPage({ title, standfirst, breadcrumb = [ACCOUNT_CRUMB], children }: AccountPageProps) {
  return (
    <>
      <PageHeader breadcrumb={breadcrumb} label="Your account" title={title} standfirst={standfirst} />
      <Section>
        <div className="grid gap-y-12 lg:grid-cols-12 lg:gap-x-gutter">
          <div className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-8">
              <AccountRail />
            </div>
          </div>
          <div className="account-main min-w-0 lg:col-span-8 lg:col-start-5">{children}</div>
        </div>
      </Section>
    </>
  );
}
