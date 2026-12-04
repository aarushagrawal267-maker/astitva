/**
 * How a maker is named and pictured across the Makers pages, cards and search.
 *
 * - Name: a published maker goes by the name they gave the house. A demonstration record carries an
 *   internal label ("Demonstration maker · …"), so it is shown as its workshop ("The Dhokra workshop");
 *   the page's one Demonstration label and the site notice carry the rest.
 * - Picture: the portrait when published; otherwise a whole piece from the maker's bench (never a crop
 *   of a painting or textile); failing that, the craft's render.
 */
import { getPieces } from "@/content";
import type { Piece } from "@/content/types";

const INTERNAL_LABEL = /^Demonstration maker\b/i;

export interface MakerName {
  /** Title form, e.g. "The Dhokra workshop". */
  name: string;
  /** Mid-sentence form, e.g. "the Dhokra workshop". */
  inSentence: string;
  /** True when the name already says the craft (so cards need not repeat it). */
  namesCraft: boolean;
}

export function makerName(maker: { label: string }, craftName: string): MakerName {
  if (craftName && INTERNAL_LABEL.test(maker.label)) {
    return { name: `The ${craftName} workshop`, inSentence: `the ${craftName} workshop`, namesCraft: true };
  }
  return { name: maker.label, inSentence: maker.label, namesCraft: false };
}

/** "Bastar, Chhattisgarh"; a district that already names its state is not repeated ("Odisha and Assam"). */
export function makerPlace(district: string, state: string): string {
  if (!state || district.includes(state)) return district;
  if (!district) return state;
  return `${district}, ${state}`;
}

/** Pieces from this maker's bench, in catalogue order. */
export function benchPieces(makerSlug: string): Piece[] {
  return getPieces().filter((p) => p.makerSlug === makerSlug);
}
