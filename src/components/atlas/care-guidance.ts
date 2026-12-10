/**
 * Care guidance by material, shared by the care index (/care) and the craft care guides (/care/[craft]).
 * General guidance only: the care notes on a piece's own page, and on the card sent with it, take
 * precedence.
 */
import { placeLabel } from "@/content";
import type { Craft } from "@/content/types";

export interface MaterialCare {
  /** Key used to group crafts on the care index. */
  key: "textile" | "metal" | "wood" | "clay";
  /** Heading on the care index, e.g. "Metal". */
  title: string;
  /** The material in a sentence, e.g. "metal". */
  noun: string;
  handling: string;
  cleaning: string;
  keeping: string;
  /** When to stop and write to the house instead. */
  ask: string;
}

const CLAY: MaterialCare = {
  key: "clay",
  title: "Clay and stone",
  noun: "fired clay",
  handling: "Lift with both hands, from the body. Never by a handle, spout or rim alone.",
  cleaning: "Clean with a barely damp cloth and dry at once. Unglazed and low-fired bodies take up water.",
  keeping: "Stand it on a level, padded surface, away from the edge of a shelf.",
  ask: "A chip or a hairline crack. Write to us before using the piece again or mending it.",
};

export const MATERIAL_CARE: readonly MaterialCare[] = [
  {
    key: "textile",
    title: "Textiles and painted cloth",
    noun: "cloth",
    handling: "Hang or lay it out of direct sun. Natural dyes and pigments soften in strong light over the years.",
    cleaning: "Dust lightly with a soft brush. Never wet a painted surface; wash dyed cloth only where its own notes allow it.",
    keeping: "Store flat, or rolled loosely around a wide tube with the face outward, wrapped in unbleached muslin.",
    ask: "A mark, a tear or loose threads. Write to us before any cleaning or repair.",
  },
  {
    key: "metal",
    title: "Metal",
    noun: "metal",
    handling: "Handle with clean, dry hands. Oils from the skin darken metal over time.",
    cleaning: "Wipe with a soft dry cloth. Avoid commercial polish unless the piece's own notes allow it.",
    keeping: "Keep dry and away from salt air. Wrap in unbleached cotton, never in plastic.",
    ask: "The patina is part of the piece. Write to us before removing any of it, or before re-polishing.",
  },
  {
    key: "wood",
    title: "Wood and lacquer",
    noun: "carved or turned wood, and lac",
    handling: "Keep away from direct heat, strong sun and standing water. Lac softens with warmth.",
    cleaning: "Dust gently with a soft dry cloth. No sprays, oils or wax.",
    keeping: "Store at room temperature, out of damp, where pieces cannot knock together.",
    ask: "A chip in the lac or a crack in the wood. Write to us before trying to fill or touch it up.",
  },
  CLAY,
];

const FAMILY_TO_MATERIAL: Record<string, MaterialCare["key"]> = {
  Textile: "textile",
  Painting: "textile",
  Metal: "metal",
  Wood: "wood",
  Ceramic: "clay",
};

/** The material guidance for a craft (falls back to clay, the most cautious). */
export function materialCareFor(craft: Pick<Craft, "family">): MaterialCare {
  const key = FAMILY_TO_MATERIAL[craft.family] ?? "clay";
  return MATERIAL_CARE.find((m) => m.key === key) ?? CLAY;
}

/**
 * "Bastar, Chhattisgarh" (placeLabel from the content layer): "" while the region is to be confirmed, so
 * callers leave the place out rather than print a placeholder. A region that names its state is not repeated.
 */
export function craftPlace(craft: Pick<Craft, "region" | "state">): string {
  return placeLabel(craft.region, craft.state && craft.region.includes(craft.state) ? "" : craft.state);
}

/** "Dhokra, Bastar" for alt text and captions; the craft's name alone while its region is to be confirmed. */
export function craftWithPlace(craft: Pick<Craft, "name" | "region">): string {
  const place = placeLabel(craft.region, "");
  return place ? `${craft.name}, ${place}` : craft.name;
}
