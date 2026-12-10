import type { Metadata } from "next";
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

/**
 * VerifyResult renders the page top (the verdict as PageHeader) and the record Sections. The params are awaited
 * here, with no Suspense fallback: generateStaticParams gives them at build time (docs: dynamic-routes.md, "With
 * generateStaticParams"), so the prerendered HTML holds the verdict itself and reads without JavaScript.
 */
export default async function VerifyResultPage({ params }: { params: Params }) {
  const { code } = await params;
  return <VerifyResult code={decodeURIComponent(code)} />;
}
