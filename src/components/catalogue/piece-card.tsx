/**
 * The piece card now lives in the page system (src/components/system/piece-card.tsx): one style
 * everywhere. Re-exported here so existing catalogue imports keep working.
 */
import type { Piece } from "@/content/types";
import "./catalogue.css";

export { PieceCard, type PieceCardProps } from "@/components/system/piece-card";

function weeks([a, b]: [number, number]) {
  return a === b ? `${a} weeks` : `${a}–${b} weeks`;
}

/** "Made in 3–6 weeks · H 22 cm": the one-line detail used by list rows (search results). */
export function pieceDetailLine(p: Piece): string {
  const h = `${p.dimensionsConfirmed === false ? "approx. " : ""}H ${p.dimensionsCm.h} cm`;
  if (p.edition.kind === "ONE_OF_A_KIND") return `One of a kind · ${h}`;
  if (p.edition.kind === "LIMITED" && p.edition.size) return `Edition of ${p.edition.size} · ${h}`;
  return `Made in ${weeks(p.leadWeeks)} · ${h}`;
}
