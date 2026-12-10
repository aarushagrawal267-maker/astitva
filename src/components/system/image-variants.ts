/**
 * Smaller image variants that already exist on disk, as an <img srcSet>.
 *
 * Every demonstration render under public/demo/images/<slug>/ ships `hero.webp` (1600 × 2000) and
 * `hero-800.webp` (800 × 1000), written by scripts/demo. A plate or card that shows `hero.webp` lists
 * both, so a phone downloads the 800 px file instead of the 1600 px one. Other paths (product photos,
 * details, portraits) return null and keep a single `src` until their variants are generated.
 *
 * Pure string work, so it runs the same on the server and in client components.
 */
const DEMO_HERO = /^(.*\/demo\/images\/[^/?#]+\/)hero\.webp$/;

/** The `srcSet` for `src`, or null when no smaller variant is known to exist. */
export function imageSrcSet(src: string | null | undefined): string | null {
  const m = src ? DEMO_HERO.exec(src) : null;
  if (!m) return null;
  return `${m[1]}hero-800.webp 800w, ${m[1]}hero.webp 1600w`;
}
