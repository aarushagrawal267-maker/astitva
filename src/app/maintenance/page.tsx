import type { Metadata } from "next";
import { Suspense } from "react";
import { SkipLink } from "@/components/ui/skip-link";
import { ShopHeader } from "@/components/layout/shop-shell";
import { StatusPage } from "@/components/layout/status-page";
import { maintenanceCopy } from "@/messages/en/shell";
import { placeholderSeller } from "@/messages/en/navigation";
import "@/components/layout/shell.css";

export const metadata: Metadata = { title: maintenanceCopy.metaTitle, robots: { index: false, follow: false } };

/** Return time: the edge rule rewrites here with ?until=<ISO 8601>; shown in India time. */
async function ReturnTime({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams)["until"];
  const until = typeof raw === "string" ? new Date(raw) : null;
  if (!until || Number.isNaN(until.getTime())) return <p>{maintenanceCopy.returnUnknown}</p>;
  const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(until);
  return <p>{maintenanceCopy.returnAt(when)}</p>;
}

export default function MaintenancePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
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
                <ReturnTime searchParams={searchParams} />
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
