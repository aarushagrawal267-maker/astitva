import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section, TextLink } from "@/components/system";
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
      <PageHeader
        label="The Register"
        title="Verify a piece"
        standfirst="Enter the code printed on the certificate card. The check is private: nothing about the owner is ever shown."
      />
      <Section aria-label="Check a code">
        <div className="verify-narrow">
          <VerifyForm />
          <div className="verify-note">
            <p className="muted">Preview: this page checks demonstration codes only.</p>
            <TextLink href="/authenticity">How authenticity works</TextLink>
          </div>
        </div>
      </Section>
      <Section className="demo-codes" aria-labelledby="demo-codes-h" heading={{ id: "demo-codes-h", title: "Sample codes" }}>
        <ul className="verify-narrow">
          {samples.map(([c, label]) => (
            <li key={c} className="type-body">
              <Link href={`/verify/${c}`}>
                <span className="tabular">{c}</span>
              </Link>{" "}
              · {label}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
  return (
    <Suspense fallback={home}>
      <VerifyQuery>{home}</VerifyQuery>
    </Suspense>
  );
}
