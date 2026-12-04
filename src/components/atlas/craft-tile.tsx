/**
 * CraftTile: one craft in the crafts index and in "Related by hand" (RESTRUCTURE_PLAN §4): the
 * craft's render in a 4:5 Plate, its name and its region. No badges.
 */
import type { Craft } from "@/content/types";
import { ImageTile } from "@/components/catalogue/image-tile";

/** The 800 px render where one exists (the tiles are at most a quarter of the page wide). */
function tileImage(src: string): string {
  return src.replace(/\/hero\.webp$/, "/hero-800.webp");
}

export function CraftTile({ craft, priority = false }: { craft: Craft; priority?: boolean }) {
  return (
    <ImageTile
      href={`/crafts/${craft.slug}`}
      title={craft.name}
      meta={craft.region}
      image={tileImage(craft.image)}
      fallbackSrc={craft.image}
      alt={`${craft.name}, ${craft.region}`}
      priority={priority}
    />
  );
}
