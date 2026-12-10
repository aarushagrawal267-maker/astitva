/**
 * CraftTile: one craft in "Browse by craft" on /collections and /crafts, the care guides and "More crafts"
 * (RESTRUCTURE_PLAN §4): a 4:5 Plate, the craft's name and its place. No badges.
 *
 * A demonstration craft shows its render. One of the house's own crafts shows the founder's piece in it
 * as its card image (the transparent cut-out, `images.card`), standing on the paper plate like the piece
 * cards, rather than the in-room photograph. The place line is left out while the region is to be
 * confirmed (placeLabel).
 */
import { getPieces } from "@/content";
import type { Craft } from "@/content/types";
import { ImageTile } from "@/components/catalogue/image-tile";
import { craftPlace, craftWithPlace } from "./care-guidance";

/** The 800 px demo render where one exists (the tiles are at most a third of the page wide); other images as given. */
function tileImage(src: string): string {
  return src.includes("/demo/images/") ? src.replace(/\/hero\.webp$/, "/hero-800.webp") : src;
}

/** The card cut-out of the house's own piece in this craft, if there is one. */
function houseCard(craft: Craft): string | null {
  if (craft.isDemo) return null;
  const p = getPieces().find((x) => x.craftSlug === craft.slug && !x.isDemo && x.images.card && x.images.card === x.images.cutout);
  return p?.images.card ?? null;
}

export interface CraftTileProps {
  craft: Craft;
  /** Where the tile leads; the craft page by default (the care index links to the care guide). */
  href?: string;
  /** The line under the name; the craft's place by default (none while it is to be confirmed). */
  meta?: string;
  priority?: boolean;
}

export function CraftTile({ craft, href = `/crafts/${craft.slug}`, meta = craftPlace(craft), priority = false }: CraftTileProps) {
  const card = houseCard(craft);
  return (
    <ImageTile
      href={href}
      title={craft.name}
      meta={meta || undefined}
      image={card ?? tileImage(craft.image)}
      fallbackSrc={craft.image}
      alt={craftWithPlace(craft)}
      priority={priority}
      mount={card ? "cutout" : craft.isDemo ? undefined : "photo"}
    />
  );
}
