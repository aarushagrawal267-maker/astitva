import type { Metadata } from "next";
import { ABOUT_CRUMB, LegalDraftBanner, RelatedLinks } from "@/components/editorial";
import { RuledSteps } from "@/components/services";
import { PageHeader, Section } from "@/components/system";

export const metadata: Metadata = { title: "Maker Charter", description: "The public commitments the house makes to every maker, and how each one is evidenced." };

const VERSION = "0.1-draft";
const UPDATED = "2026-12-04";

const COMMITMENTS = [
  { title: "Named credit", promise: "Every piece carries its maker's name, or a label the maker chose, on its page and certificate.", evidence: "The certificate record names the maker; withdrawals of consent are honoured and logged." },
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
        label="The House"
        title="Maker Charter"
        standfirst="What the house commits to every maker, and how you can see that we keep it."
      />
      <Section heading={{ title: "Our commitments" }}>
        <LegalDraftBanner version={VERSION} updated={UPDATED} className="mb-12 max-w-[66ch]" />
        <RuledSteps
          steps={COMMITMENTS.map((c) => ({
            title: c.title,
            body: (
              <>
                <p>{c.promise}</p>
                <p className="mt-2 text-text-muted"><em>How we evidence it:</em> {c.evidence}</p>
              </>
            ),
          }))}
        />
      </Section>
      <RelatedLinks links={[{ label: "How made to order works", href: "/house/model" }, { label: "Impact", href: "/impact" }, { label: "Authenticity", href: "/authenticity" }]} />
    </>
  );
}
