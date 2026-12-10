import type { Metadata } from "next";
import { ABOUT_CRUMB, AboutNav, ImpactFigure, NextChapter } from "@/components/editorial";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";

export const metadata: Metadata = { title: "Impact", description: "What reaches makers, reported only from real records." };

/**
 * Frontend-only: no verified records exist yet, so every figure is null and renders its honest empty
 * state. `method` says which record each figure will be computed from.
 */
const figures: { label: string; value: number | null; method: string }[] = [
  { label: "Makers paid", value: null, method: "From settled payouts, recorded against each commission." },
  { label: "Share of price paid to makers", value: null, method: "From each piece’s cost sheet and the payouts recorded against it." },
  { label: "Pieces delivered with certificates", value: null, method: "From delivered orders whose certificate has been issued." },
  { label: "Districts reached", value: null, method: "From the district on each maker’s record." },
];

/** /impact: the figures once any exist (until then, one plain sentence), then how each will be calculated. */
export default function ImpactPage() {
  const published = figures.some((f) => f.value !== null);
  return (
    <>
      <PageHeader
        breadcrumb={[ABOUT_CRUMB]}
        label="Impact"
        title="What reaches the makers"
        standfirst="We publish numbers only from real orders and payouts. Until those exist, this page says so."
      />
      <AboutNav current="/impact" />

      <Section aria-labelledby="impact-figures">
        <h2 id="impact-figures" className="type-h3 m-0 text-text">
          The figures
        </h2>
        {published ? (
          <dl className="m-0 mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
            {figures.map((f) => (
              <ImpactFigure key={f.label} label={f.label} value={f.value} />
            ))}
          </dl>
        ) : (
          <p className="type-body-l mt-4 mb-0 max-w-[52ch] text-text">Figures are published here after the first settled payouts.</p>
        )}
      </Section>

      <Section tone="sandstone" aria-labelledby="impact-method">
        <Split
          aside={
            <SectionHeading
              id="impact-method"
              title="How figures will be calculated"
              intro="Each figure comes from settled payouts and delivered orders, reviewed before publication. Every piece page shows its own price breakdown."
            />
          }
        >
          <dl className="m-0 border-t border-line">
            {figures.map((f) => (
              <div key={f.label} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
                <dt className="type-card-title text-text">{f.label}</dt>
                <dd className="type-body m-0 text-text-muted">{f.method}</dd>
              </div>
            ))}
          </dl>
          <ul className="m-0 mt-8 flex list-none flex-wrap gap-x-10 gap-y-4 p-0">
            <li>
              <TextLink href="/house/model">How a price is built</TextLink>
            </li>
            <li>
              <TextLink href="/house/charter">Read the Maker Charter</TextLink>
            </li>
          </ul>
        </Split>
      </Section>

      <NextChapter current="/impact" />
    </>
  );
}
