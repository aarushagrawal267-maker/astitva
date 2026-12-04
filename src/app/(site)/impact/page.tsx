import type { Metadata } from "next";
import { EditorialPage, ImpactFigure } from "@/components/editorial";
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
    <EditorialPage eyebrow="Impact" title="What reaches the makers" dek="We publish numbers only from real orders and payouts. Until those exist, this page says so.">
      <dl className="grid gap-6 sm:grid-cols-2 not-prose">{figures.map((f) => <ImpactFigure key={f.label} {...f} />)}</dl>
      <h2>How figures will be calculated</h2>
      <p>Each figure comes from settled payouts and delivered orders, reviewed before publication. Every piece page shows its own price breakdown.</p>
    </EditorialPage>
  );
}
