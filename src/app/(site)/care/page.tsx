import type { Metadata } from "next";
import { EditorialPage } from "@/components/editorial";
export const metadata: Metadata = { title: "Care", description: "Looking after handmade textiles, metal, wood and clay." };
export default function Page() {
  return (
    <EditorialPage eyebrow="Care" title="Caring for handmade work" dek="General guidance. Each piece page lists its own care notes, which take precedence.">
      <h2>Textiles</h2><p>Dry clean or hand wash cold. Dry flat, away from direct sun. Store folded in muslin.</p>
      <h2>Metal</h2><p>Wipe with a soft dry cloth. Avoid commercial polish unless the piece notes allow it.</p>
      <h2>Wood and lacquer</h2><p>Keep away from heat and standing water. Dust gently.</p>
      <h2>Clay and stone</h2><p>Handle with both hands. Clean with a barely damp cloth.</p>
    </EditorialPage>
  );
}
