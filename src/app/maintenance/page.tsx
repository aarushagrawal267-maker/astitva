import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section, SectionHeading, Split } from "@/components/system";
import { SkipLink } from "@/components/ui/skip-link";
import { ShopHeader } from "@/components/layout/shop-shell";
import { maintenanceCopy } from "@/messages/en/shell";
import { placeholderSeller } from "@/messages/en/navigation";
import "@/components/layout/shell.css";
import { ReturnTime } from "./return-time";

export const metadata: Metadata = { title: maintenanceCopy.metaTitle, robots: { index: false, follow: false } };

/**
 * Planned maintenance (§4.12): the reduced shell (the rest of the site is closed), then the one page
 * pattern: PageHeader with the return time as its action row, and a Section with how to reach us.
 */
export default function MaintenancePage() {
  return (
    <>
      <SkipLink />
      <ShopHeader variant="system" />
      <main id="main" tabIndex={-1}>
        <PageHeader
          label={maintenanceCopy.kicker}
          title={maintenanceCopy.heading}
          standfirst={maintenanceCopy.body}
          actions={
            <div className="grid max-w-[60ch] gap-2 border-t border-line pt-5">
              <p className="type-label m-0 text-text-muted">Expected return</p>
              <div className="type-body text-text [&_p]:m-0">
                <Suspense fallback={<p>{maintenanceCopy.returnUnknown}</p>}>
                  <ReturnTime />
                </Suspense>
              </div>
            </div>
          }
        />
        <Section aria-labelledby="maint-contact-h">
          <Split aside={<SectionHeading id="maint-contact-h" label="Client care" title={maintenanceCopy.contactHeading} intro={maintenanceCopy.contactBody} />}>
            <dl className="m-0 border-t border-line">
              <div className="grid gap-1 border-b border-line py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
                <dt className="type-small text-text-muted">Write to</dt>
                <dd className="type-body m-0 text-text">{placeholderSeller.customerCare}</dd>
              </div>
            </dl>
          </Split>
        </Section>
      </main>
      <footer className="status-closing">
        <div className="container-content">
          <p>© ASTITVA · Har Hunar Ka Apna Astitva</p>
        </div>
      </footer>
    </>
  );
}
