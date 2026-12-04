/**
 * The house signature in the interface (§1 identity, §5.7, §5B.17): the wordmark in the masthead and the
 * अ monogram in the lintel. Both are INTERIM typeset marks drawn from the house faces until the
 * commissioned wordmark and monogram are delivered as outlined SVG (§1 "Commission a refined wordmark");
 * swapping them means replacing the two SVG bodies below, nothing else.
 *
 * Accessibility (§4.3): the accessible name sits on the surrounding link ("Astitva, home"); the SVGs are
 * aria-hidden and focusable="false". `data-mark` lets the brand test count marks per viewport (§5B.17).
 */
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
