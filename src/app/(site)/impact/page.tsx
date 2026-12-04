import type { Metadata } from "next";
import { ABOUT_CRUMB, ImpactFigure } from "@/components/editorial";
import { PageHeader, Section } from "@/components/system";
import { Prose } from "@/components/ui";
export const metadata: Metadata = { title: "Impact", description: "What reaches makers, reported only from real records." };
// Frontend-only: no verified records exist yet, so every figure is null and renders its honest empty state.
const figures: { label: string; value: number | null }[] = [
  { label: "Makers paid", value: null },
  { label: "Share of price paid to makers", value: null },
  { label: "Pieces delivered with certificates", value: null },
  { label: "Districts reached", value: null },
];
export default function Page() {
  return (
    <>
      <PageHeader breadcrumb={[ABOUT_CRUMB]} label="Impact" title="What reaches the makers" standfirst="We publish numbers only from real orders and payouts. Until those exist, this page says so." />
      <Section aria-label="Figures">
        <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{figures.map((f) => <ImpactFigure key={f.label} {...f} />)}</dl>
      </Section>
      <Section heading={{ title: "How figures will be calculated" }}>
        <Prose>
          <p>Each figure comes from settled payouts and delivered orders, reviewed before publication. Every piece page shows its own price breakdown.</p>
        </Prose>
      </Section>
    </>
  );
}
