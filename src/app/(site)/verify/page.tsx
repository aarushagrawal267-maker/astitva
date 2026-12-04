import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { Link } from "@/components/ui/link";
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

const HOW = [
  { title: "Find the code", body: "Thirteen characters on the certificate card that travels with every piece. The QR on the card opens the same check." },
  { title: "Read the verdict", body: "The register answers at once: current, replaced, under review or withdrawn, with the record of who made the piece and where." },
  { title: "Nothing private is shown", body: "The check never shows the owner, the order or the price paid. Anyone holding the card can run it." },
] as const;

/** Static page; a ?code= query (the form's GET fallback) is handled in the browser by VerifyQuery. */
export default function VerifyPage() {
  const samples: { code: string; label: string }[] = [
    ...demoCertificateCodes.slice(0, 1).map((code) => ({ code, label: "Demonstration certificate" })),
    ...demoStatusCertificates.map(({ code, status }) => ({ code, label: STATUS_LABEL[status] })),
    { code: NOT_FOUND_SAMPLE_CODE, label: "Not in the register" },
    { code: MISTYPED_SAMPLE_CODE, label: "Mistyped" },
  ];
  const home = (
    <>
      <PageHeader
        breadcrumb={[{ label: "Contact Us", href: "/contact" }]}
        label="The Register"
        title="Verify a piece"
        standfirst="Enter the code printed on the certificate card. The check is private: nothing about the owner is ever shown."
      />
      <Section aria-label="Check a code">
        <Split
          aside={
            <div className="verify-entry">
              <VerifyForm />
              <TextLink href="/authenticity">How authenticity works</TextLink>
            </div>
          }
        >
          <ol className="verify-how" aria-label="How the check works">
            {HOW.map((h, i) => (
              <li key={h.title}>
                <span aria-hidden="true" className="verify-how__n">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h2 className="type-h4 verify-how__title">{h.title}</h2>
                  <p className="verify-how__body">{h.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Split>
      </Section>
      <Section tone="sandstone" className="demo-codes" aria-labelledby="demo-codes-h">
        <Split
          aside={
            <SectionHeading
              id="demo-codes-h"
              label="Preview"
              title="Sample codes"
              intro="This preview checks demonstration codes only. Open one to see how each verdict reads."
            />
          }
        >
          <ul className="verify-samples">
            {samples.map((s) => (
              <li key={s.code}>
                <Link href={`/verify/${s.code}`} variant="plain" className="verify-sample">
                  <span className="verify-sample__code tabular">{s.code}</span>
                  <span className="verify-sample__label">{s.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Split>
      </Section>
    </>
  );
  return (
    <Suspense fallback={home}>
      <VerifyQuery>{home}</VerifyQuery>
    </Suspense>
  );
}
