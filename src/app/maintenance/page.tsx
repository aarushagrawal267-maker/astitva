import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section } from "@/components/system";
import { SkipLink } from "@/components/ui/skip-link";
import { ShopHeader } from "@/components/layout/shop-shell";
import { maintenanceCopy } from "@/messages/en/shell";
import { placeholderSeller } from "@/messages/en/navigation";
import "@/components/layout/shell.css";
import { ReturnTime } from "./return-time";

export const metadata: Metadata = { title: maintenanceCopy.metaTitle, robots: { index: false, follow: false } };

export default function MaintenancePage() {
  return (
    <>
      <SkipLink />
      <ShopHeader variant="system" />
      <main id="main" tabIndex={-1}>
        <PageHeader label={maintenanceCopy.kicker} title={maintenanceCopy.heading} standfirst={maintenanceCopy.body} />
        <Section>
          <div className="grid max-w-[60ch] gap-10">
            <div className="type-body-l text-ink">
              <Suspense fallback={<p>{maintenanceCopy.returnUnknown}</p>}>
                <ReturnTime />
              </Suspense>
            </div>
            <div className="border-t border-line pt-6">
              <h2 className="type-h4">{maintenanceCopy.contactHeading}</h2>
              <p className="type-body mt-2">{maintenanceCopy.contactBody}</p>
              <p className="type-body mt-2 text-teak">{placeholderSeller.customerCare}</p>
            </div>
          </div>
        </Section>
      </main>
    </>
  );
}
