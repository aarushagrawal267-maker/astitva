import type { Metadata } from "next";
import Link from "next/link";
import { ABOUT_CRUMB, AboutNav, LegalDraftBanner, NextChapter, PullQuote } from "@/components/editorial";
import { RuledSteps } from "@/components/services";
import { Button, PageHeader, Section, SectionHeading, Split } from "@/components/system";
import { BELIEF } from "../../about/about-content";
import { REPLY_WINDOW } from "@/messages/en/shell";

export const metadata: Metadata = { title: "Maker Charter", description: "The public commitments the house makes to every maker, and how each one is evidenced." };

const VERSION = "0.1-draft";
const UPDATED = "2026-12-04";

const COMMITMENTS = [
  { title: "Named credit", promise: "Every piece names the workshop that made it on its page and certificate, and its maker by name, or by a label they chose, once they agree.", evidence: "The certificate record names the maker; withdrawals of consent are honoured and logged." },
  { title: "Written agreements", promise: "Every maker works with us under a signed agreement in a language they read.", evidence: "Agreement versions and signature dates are kept on the maker's record." },
  { title: "Materials advance", promise: "Materials are paid for before making begins, so a maker never funds our orders.", evidence: "Each advance is recorded against the commission." },
  { title: "Payment timelines", promise: "Makers are paid on commission, not on sale, within the timeline set in their agreement.", evidence: "Payout dates are recorded and the impact figures are computed from them." },
  { title: "No middlemen", promise: "We commission makers directly, or through cooperatives they belong to and choose.", evidence: "The paying party is recorded for every payout." },
  { title: "Consent", promise: "Makers decide what is published about them: name, portrait, story and workshop.", evidence: "Consent is recorded per item and can be withdrawn at any time." },
  { title: "Apprenticeship", promise: "Where a maker trains apprentices, the house supports the training and credits it.", evidence: "Support is recorded against the maker's record." },
];

/** /house/charter (§3.10): numbered commitments, each with how we evidence it. Draft until approved. */
export default function MakerCharterPage() {
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB]}
        label="Seven commitments"
        title="Maker Charter"
        standfirst="What the house commits to every maker, and how you can see that we keep it."
      />
      <AboutNav current="/house/charter" />
      <Section aria-labelledby="charter-commitments">
        <Split
          aside={
            <div className="lg:sticky lg:top-32">
              <SectionHeading
                id="charter-commitments"
                title="Our commitments"
                intro="Each commitment is paired with the record that shows it is kept."
              />
              <LegalDraftBanner version={VERSION} updated={UPDATED} />
            </div>
          }
        >
          <RuledSteps
            steps={COMMITMENTS.map((c) => ({
              title: c.title,
              body: (
                <>
                  <p className="m-0">{c.promise}</p>
                  <p className="type-small mt-3 mb-0 text-text-muted">
                    <span className="type-label text-text-muted">How we evidence it</span>
                    <span className="mt-1 block">{c.evidence}</span>
                  </p>
                </>
              ),
            }))}
          />
        </Split>
      </Section>
      <Section tone="lamp" aria-label="The belief the Charter rests on">
        <PullQuote cite="The belief the house is built on">{BELIEF}</PullQuote>
      </Section>
      <Section
        aria-labelledby="charter-join"
        heading={{
          id: "charter-join",
          title: "Work with the house",
          intro: `If you practise a craft, alone or as a group, tell us about your work. We reply within ${REPLY_WINDOW.collaborations}.`,
        }}
      >
        <Button asChild>
          <Link href="/collaborations?as=artisan" prefetch={false}>
            Register to collaborate
          </Link>
        </Button>
      </Section>
      <NextChapter current="/house/charter" />
    </>
  );
}
