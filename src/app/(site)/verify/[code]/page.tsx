import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/system";
import { VerifyResult, prerenderedVerifyCodes } from "@/components/provenance";
import "@/components/provenance/provenance.css";

type Params = Promise<{ code: string }>;

export const metadata: Metadata = {
  title: "Certificate check",
  description: "The register's answer for one ASTITVA certificate code.",
  robots: { index: false, follow: false },
};

/**
 * The demo register and the two sample codes are prerendered (the static export has only these;
 * other codes are answered on /verify?code=, see components/provenance/routes.ts). A server build
 * still answers any other code at request time.
 */
export function generateStaticParams() {
  return prerenderedVerifyCodes().map((code) => ({ code }));
}

async function Result({ params }: { params: Params }) {
  const { code } = await params;
  return <VerifyResult code={decodeURIComponent(code)} />;
}

/** VerifyResult renders the page top (the verdict as PageHeader) and the record Sections. */
export default function VerifyResultPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={<PageHeader breadcrumb={[{ label: "Verify a piece", href: "/verify" }]} label="The Register" title="Checking the register…" />}
    >
      <Result params={params} />
    </Suspense>
  );
}
