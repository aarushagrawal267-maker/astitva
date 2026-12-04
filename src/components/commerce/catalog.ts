/** Demo price snapshot used by the client bag until the catalogue is wired (all DEMO). */
export type BagPieceInfo = { title: string; priceMinor: number };

const DEMO: Record<string, BagPieceInfo> = {
  "blue-pottery-vase": { title: "Blue pottery vase", priceMinor: 1_850_000 },
  "pattachitra-scroll": { title: "Pattachitra scroll", priceMinor: 2_400_000 },
  "bidriware-box": { title: "Bidriware box", priceMinor: 3_200_000 },
};

export function pieceInfo(slug: string): BagPieceInfo {
  return DEMO[slug] ?? { title: slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()), priceMinor: 1_500_000 };
}
