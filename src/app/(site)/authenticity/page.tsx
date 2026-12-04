import type { Metadata } from "next";
import Link from "next/link";
import { EditorialPage } from "@/components/editorial";
export const metadata: Metadata = { title: "Authenticity", description: "How certificates work, and what they cannot prove." };
export default function Page() {
  return (
    <EditorialPage eyebrow="Provenance" title="Authenticity and its limits" dek="Each piece carries a certificate you can check at any time.">
      <h2>What a certificate records</h2>
      <p>The maker, craft, region, materials and date of completion, as recorded by our team at handover.</p>
      <h2>What it cannot prove</h2>
      <p>A certificate shows what we recorded and witnessed. It cannot prove events we did not observe, and it is not a government GI certification unless it says so. If a record is corrected, the history stays visible.</p>
      <p><Link href="/verify">Check a certificate</Link></p>
    </EditorialPage>
  );
}
