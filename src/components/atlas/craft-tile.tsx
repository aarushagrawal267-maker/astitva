/**
 * CraftTile: one craft in "Browse by craft" on /collections, the care guides and "More crafts" (RESTRUCTURE_PLAN §4):
 * the craft's render in a 4:5 Plate, its name and its place. No badges.
 */
import type { Craft } from "@/content/types";
import { ImageTile } from "@/components/catalogue/image-tile";
import { craftPlace } from "./care-guidance";

/** The 800 px demo render where one exists (the tiles are at most a third of the page wide); other images as given. */
function tileImage(src: string): string {
  return src.includes("/demo/images/") ? src.replace(/\/hero\.webp$/, "/hero-800.webp") : src;
}

export interface CraftTileProps {
  craft: Craft;
  /** Where the tile leads; the craft page by default (the care index links to the care guide). */
  href?: string;
  /** The line under the name; the craft's place by default. */
  meta?: string;
  priority?: boolean;
}

export function CraftTile({ craft, href = `/crafts/${craft.slug}`, meta = craftPlace(craft), priority = false }: CraftTileProps) {
  return (
    <ImageTile
      href={href}
      title={craft.name}
      meta={meta}
      image={tileImage(craft.image)}
      fallbackSrc={craft.image}
      alt={`${craft.name}, ${craft.region}`}
      priority={priority}
    />
  );
}
