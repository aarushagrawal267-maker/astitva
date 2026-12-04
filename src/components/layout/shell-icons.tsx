/**
 * Shell glyphs not yet in src/components/ui/icons.tsx (§5.7: 24 px grid, 1.5 px stroke, round joins,
 * currentColor, aria-hidden). Search and bag are the "universally understood" controls that may stand
 * without a visible word; they always carry an accessible name on their control.
 * Candidates to move into the house icon set (reported to the design-system owner).
 */
import type { ReactNode, SVGProps } from "react";

type GlyphProps = Omit<SVGProps<SVGSVGElement>, "children">;

function Glyph({ children, ...rest }: GlyphProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function SearchGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <circle cx="10.75" cy="10.75" r="6" />
      <path d="M15.25 15.25L20 20" />
    </Glyph>
  );
}

/** A soft-sided bag with a single handle; no basket or cart imagery. */
export function BagGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M5.25 8.5h13.5l-1 11.25H6.25z" />
      <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
    </Glyph>
  );
}

export function ArrowLeftGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M19.5 12h-15M10 6.5L4.5 12l5.5 5.5" />
    </Glyph>
  );
}

export function ChevronRightGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M9.5 6.5l5.5 5.5-5.5 5.5" />
    </Glyph>
  );
}

export function ChevronDownGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M6.5 9.5l5.5 5.5 5.5-5.5" />
    </Glyph>
  );
}

/** Expand / collapse mark for the mobile menu rows: a plus that loses its vertical stroke when open. */
export function PlusMinusGlyph({ open, ...props }: GlyphProps & { open: boolean }) {
  return (
    <Glyph width={20} height={20} {...props}>
      <path d="M5 12h14" />
      {open ? null : <path d="M12 5v14" />}
    </Glyph>
  );
}
