import type { Metadata } from "next";
import { ABOUT_CRUMB, AboutNav, NextChapter, PullQuote } from "@/components/editorial";
import { RuledSteps } from "@/components/services";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { Prose } from "@/components/ui";

export const metadata: Metadata = { title: "Authenticity", description: "What a certificate of provenance records, how to check one, and what it cannot prove." };

/** What a certificate records, each as recorded by the house's team at handover. */
const RECORDS = [
  { term: "Maker", detail: "The workshop that made the piece, and its maker by name, or by a label they chose, once they agree." },
  { term: "Craft and region", detail: "The craft, and the district where the piece was made." },
  { term: "Materials", detail: "What the piece is made of." },
  { term: "Date of completion", detail: "The date the piece was completed." },
  { term: "Serial", detail: "The piece’s own number in the house registry." },
];

/** /authenticity: what a certificate records, how to check one, and its limits. */
export default function AuthenticityPage() {
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB]}
        label="Provenance"
        title="Authenticity and its limits"
        standfirst="Every piece carries a certificate of provenance that anyone can check with its code. Here is what it records, how to check it, and what it cannot prove."
        plate={{ src: "/demo/images/bidri-vase/hero.webp", alt: "A slender Bidri vase with silver inlay on a black ground", caption: "Bidri vase, Bidar", demo: true }}
      />
      <AboutNav current="/authenticity" />

      <Section aria-labelledby="auth-records">
        <Split
          aside={
            <SectionHeading
              id="auth-records"
              title="What a certificate records"
              intro="Recorded by our team at handover, and entered in the house registry under the piece’s own serial."
            />
          }
        >
          <dl className="m-0 border-t border-line">
            {RECORDS.map((r) => (
              <div key={r.term} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="type-card-title text-text">{r.term}</dt>
                <dd className="type-body m-0 text-text-muted">{r.detail}</dd>
              </div>
            ))}
          </dl>
        </Split>
      </Section>

      <Section tone="sandstone" aria-labelledby="auth-check">
        <Split
          aside={
            <SectionHeading
              id="auth-check"
              title="How to check a certificate"
              intro="Anyone can check a certificate, at any time, without an account."
            />
          }
        >
          <RuledSteps
            steps={[
              { title: "Find the code", body: "Each certificate card carries a printed code." },
              { title: "Enter it at Verify a piece", body: "The check is private: nothing about the owner is ever shown." },
              {
                title: "Read the record",
                body: "You see the record as it stands today. If it has been replaced, put under review or withdrawn, the page says so.",
              },
            ]}
          />
          <div className="mt-8">
            <TextLink href="/verify">Verify a piece</TextLink>
          </div>
        </Split>
      </Section>

      <Section aria-labelledby="auth-limits">
        <Split aside={<PullQuote>A certificate shows what we recorded and witnessed.</PullQuote>}>
          <h2 id="auth-limits" className="type-h3 m-0 text-text">
            What it cannot prove
          </h2>
          <Prose className="mt-6">
            <p>
              A certificate cannot prove events we did not observe. It is not a government GI certification unless it says so: where a
              craft holds a Geographical Indication, we state that status only where it can be verified.
            </p>
            <p>
              If a record is corrected, the history stays visible: Verify a piece shows a replaced certificate as replaced, never as
              current.
            </p>
          </Prose>
          <div className="mt-8">
            <TextLink href="/journal/why-provenance-matters">Read “Why provenance matters”</TextLink>
          </div>
        </Split>
      </Section>

      <NextChapter current="/authenticity" />
    </>
  );
}
