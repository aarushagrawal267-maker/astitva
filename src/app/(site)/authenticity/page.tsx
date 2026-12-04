import type { Metadata } from "next";
import { ABOUT_CRUMB, EditorialPage } from "@/components/editorial";
export const metadata: Metadata = { title: "Authenticity", description: "How certificates work, and what they cannot prove." };
export default function Page() {
  return (
    <EditorialPage
      breadcrumb={[ABOUT_CRUMB]}
      eyebrow="Provenance"
      title="Authenticity and its limits"
      dek="Each piece carries a certificate you can check at any time."
      related={[{ label: "Check a certificate", href: "/verify" }]}
    >
      <h2>What a certificate records</h2>
      <p>The maker, craft, region, materials and date of completion, as recorded by our team at handover.</p>
      <h2>What it cannot prove</h2>
      <p>A certificate shows what we recorded and witnessed. It cannot prove events we did not observe, and it is not a government GI certification unless it says so. If a record is corrected, the history stays visible.</p>
    </EditorialPage>
  );
}
