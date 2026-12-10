/**
 * The house signature in the interface (§1 identity, §5.7, §5B.17): the wordmark in the masthead and the
 * अ monogram in the lintel. Both are INTERIM typeset marks drawn from the house faces until the
 * commissioned wordmark and monogram are delivered as outlined SVG (§1 "Commission a refined wordmark");
 * swapping them means replacing the two SVG bodies below, nothing else.
 *
 * Accessibility (§4.3): the accessible name sits on the surrounding link ("Astitva, home"); the SVGs are
 * aria-hidden and focusable="false". `data-mark` lets the brand test count marks per viewport (§5B.17).
 */
import { asset } from "@/lib/asset";
import { cn } from "@/lib/cn";

export interface MarkProps {
  className?: string;
}

/** Wordmark: set from x = 0 so its first letter sits on the page margin; scales with its box. */
export function Wordmark({ className }: MarkProps) {
  return (
    <svg
      viewBox="0 0 118 24"
      className={cn("block h-auto overflow-visible", className)}
      aria-hidden="true"
      focusable="false"
      data-mark="wordmark"
    >
      <text
        x="0"
        y="19"
        textAnchor="start"
        fill="currentColor"
        style={{ fontFamily: "var(--font-serif)", fontSize: "22px", letterSpacing: "0.16em", fontWeight: 400 }}
      >
        ASTITVA
      </text>
    </svg>
  );
}

/** Monogram: the अ, drawn in the native hand at 28 px (tested at 1× and 2×, §4.1.1). */
export function Monogram({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn("block", className)} aria-hidden="true" focusable="false" data-mark="monogram">
      <text
        x="14"
        y="21"
        textAnchor="middle"
        fill="currentColor"
        lang="hi"
        style={{ fontFamily: "var(--font-devanagari)", fontSize: "22px" }}
      >
        अ
      </text>
    </svg>
  );
}

/**
 * The round ASTITVA logo (founder changes 10 Dec, §2): a raster file from public/brand, through asset()
 * so it resolves under the static export's base path. Decorative here: the surrounding link carries the
 * accessible name, so alt is empty. `size` is the rendered box in CSS pixels; the 160 px file covers
 * header sizes at 2x. The footer logo (96 px, 128 px from 1024 px) lists the 256 px file, with the 512 px
 * file for 3x screens, and loads lazily: it is far below the fold.
 */
const LARGE_SIZES = "(min-width: 64rem) 128px, 96px";

export function Logo({ className, size = "small" }: MarkProps & { size?: "small" | "large" }) {
  const large = size === "large";
  const src = asset(large ? "/brand/astitva-logo-256.webp" : "/brand/astitva-logo-160.webp");
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed-size brand file; the static export does not optimise images
    <img
      src={src}
      {...(large
        ? {
            srcSet: `${src} 256w, ${asset("/brand/astitva-logo-512.webp")} 512w`,
            sizes: LARGE_SIZES,
            loading: "lazy" as const,
          }
        : {})}
      alt=""
      width={large ? 256 : 160}
      height={large ? 256 : 160}
      decoding="async"
      className={cn("block rounded-full", className)}
      data-mark="logo"
    />
  );
}
