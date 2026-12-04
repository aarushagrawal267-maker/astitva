import { getCraft, getPiece } from "@/content";

export type LineMeta = {
  /** The piece's hero, or null when it has none. */
  image: string | null;
  /** The craft's render, so a plate is never empty. */
  fallback: string | null;
  /** "Dhokra · Bastar" */
  craft: string;
  /** "One of a kind", "Edition of 12" or "Made to order" */
  edition: string;
  /** "Ready to leave the workshop in 3–6 weeks" */
  lead: string;
};

/** What a bag line, a summary row and the Commission Letter say about a piece, from the content layer. */
export function lineMeta(slug: string): LineMeta {
  const piece = getPiece(slug);
  const craft = piece ? getCraft(piece.craftSlug) : null;
  const edition = !piece
    ? ""
    : piece.edition.kind === "ONE_OF_A_KIND"
      ? "One of a kind"
      : piece.edition.kind === "LIMITED"
        ? `Edition of ${piece.edition.size ?? ""}`.trim()
        : "Made to order";
  return {
    image: piece?.images.hero ?? null,
    fallback: craft?.image ?? null,
    craft: craft ? `${craft.name} · ${craft.region}` : "",
    edition,
    lead: piece ? `Leaves the workshop in ${piece.leadWeeks[0]}–${piece.leadWeeks[1]} weeks` : "",
  };
}

/** Insured delivery within India. Both options are insured door to door and signed for. */
export const DELIVERY = {
  standard: { label: "Insured standard", detail: "7–10 working days after the piece leaves the workshop", minor: 0 },
  express: { label: "Insured express", detail: "3–5 working days after the piece leaves the workshop", minor: 150_000 },
} as const;
export type DeliveryKey = keyof typeof DELIVERY;
