import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoRibbon, Link } from "@/components/ui";
import { MISTYPED_SAMPLE_CODE, NOT_FOUND_SAMPLE_CODE, VerifyForm } from "@/components/provenance";
import { demoCertificateCodes, demoStatusCertificates } from "@/content";
import "@/components/provenance/provenance.css";
import { VerifyQuery } from "./verify-query";

export const metadata: Metadata = {
  title: "Verify a piece",
  description: "Check an ASTITVA certificate code against the register.",
  robots: { index: false, follow: false },
};

const STATUS_LABEL = { SUPERSEDED: "Replaced", SUSPENDED: "Under review", REVOKED: "Withdrawn" } as const;

/** Static page; a ?code= query (the form's GET fallback) is handled in the browser by VerifyQuery. */
export default function VerifyPage() {
  const samples: [string, string][] = [
    ...demoCertificateCodes.slice(0, 1).map((c) => [c, "Demonstration certificate"] as [string, string]),
    ...demoStatusCertificates.map(({ code, status }) => [code, STATUS_LABEL[status]] as [string, string]),
    [NOT_FOUND_SAMPLE_CODE, "Not in the register"],
    [MISTYPED_SAMPLE_CODE, "Mistyped"],
  ];
  const home = (
    <>
      <DemoRibbon />
      <p className="verify-eyebrow">The Register</p>
      <h1>Verify a piece</h1>
      <p>Enter the code printed on the certificate card. The check is private: nothing about the owner is ever shown.</p>
      <VerifyForm />
      <p className="muted">Preview: this page checks demonstration codes only. <Link href="/authenticity">How authenticity works</Link></p>
      <section className="demo-codes" aria-labelledby="demo-codes-h">
        <h2 id="demo-codes-h">Sample codes</h2>
        <ul>
          {samples.map(([c, label]) => (
            <li key={c}><Link href={`/verify/${c}`}><span className="tabular">{c}</span></Link> · {label}</li>
          ))}
        </ul>
      </section>
    </>
  );
  return (
    <div className="verify-col">
      <Suspense fallback={home}>
        <VerifyQuery>{home}</VerifyQuery>
      </Suspense>
    </div>
  );
}
