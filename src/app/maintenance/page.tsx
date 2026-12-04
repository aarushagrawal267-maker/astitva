import type { Metadata } from "next";
import { Suspense } from "react";
import { SkipLink } from "@/components/ui/skip-link";
import { ShopHeader } from "@/components/layout/shop-shell";
import { StatusPage } from "@/components/layout/status-page";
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
        <StatusPage
          kicker={maintenanceCopy.kicker}
          heading={maintenanceCopy.heading}
          body={
            <>
              <p>{maintenanceCopy.body}</p>
              <Suspense fallback={<p>{maintenanceCopy.returnUnknown}</p>}>
                <ReturnTime />
              </Suspense>
            </>
          }
        >
          <h2 className="type-h4">{maintenanceCopy.contactHeading}</h2>
          <p className="type-body mt-2">{maintenanceCopy.contactBody}</p>
          <p className="type-body mt-2 text-teak">{placeholderSeller.customerCare}</p>
        </StatusPage>
      </main>
    </>
  );
}
