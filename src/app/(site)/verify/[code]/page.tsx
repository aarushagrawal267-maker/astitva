import type { Metadata } from "next";
import { Suspense } from "react";
import { Link } from "@/components/ui";
import { VerifyResult, prerenderedVerifyCodes } from "@/components/provenance";
import "@/components/provenance/provenance.css";
import { TextLink } from "@/components/system";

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

export default function VerifyResultPage({ params }: { params: Params }) {
  return (
    <div className="verify-col">
      <p className="verify-eyebrow">The Register</p>
      <Suspense fallback={<p>Checking the register…</p>}><Result params={params} /></Suspense>
      <p style={{ marginTop: 48 }}><TextLink href="/verify">Check another code</TextLink></p>
    </div>
  );
}
