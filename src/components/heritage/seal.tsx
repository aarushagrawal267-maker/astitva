/**
 * The house seal (§5.6, §5B.12, §5B.17): a single circular line around the अ monogram.
 * Burgundy theme: `ink` (default) follows --text (cream); `wine` and `olive` draw in gold --accent.
 *
 * The seal appears in content only where the house attests something: the certificate, /verify
 * ACTIVE, /authenticity, the Commission Letter and the Home colophon (112 px). It is static: marks
 * never move, scale or stroke-draw (§5B.14, §5.14). The founders' badge is a separate, physical seal
 * for certificates and packaging and is never drawn here.
 */
import { cn } from "@/lib/cn";

export type SealTone = "ink" | "wine" | "olive" | "ivory";

export interface SealProps {
  /** 112 (Home colophon), 96 / 72 (/verify desktop / mobile), or another px size of at least 40. */
  size?: number;
  tone?: SealTone;
  /**
   * Accessible name. Pass `null` when adjacent text already states the attestation
   * (the seal is then decorative).
   */
  label?: string | null;
  className?: string;
}

export function Seal({ size = 112, tone = "ink", label = "Seal of the house of ASTITVA", className }: SealProps) {
  // Keep the line at about 1.25 px on screen whatever the size.
  const stroke = (1.25 * 112) / size;
  return (
    <svg
      viewBox="0 0 112 112"
      width={size}
      height={size}
      focusable="false"
      className={cn("seal", className)}
      data-tone={tone}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <circle cx={56} cy={56} r={55 - stroke / 2} fill="none" stroke="currentColor" strokeWidth={stroke} />
      {/* The monogram: Devanagari "a", the first letter of अस्तित्व, set in the native hand. */}
      <text
        x={56}
        y={56}
        lang="hi"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        fontSize={50}
        className="seal-monogram"
      >
        अ
      </text>
    </svg>
  );
}

export interface SealGlyphProps {
  /** "Verified maker" by default; `null` when the word "Verified" is already beside it. */
  label?: string | null;
  className?: string;
}

/**
 * The 14 px --olive seal glyph after "by [Maker]" on product cards (§5.8, §5B.6). A ring with a pressed
 * centre: at 14 px the monogram would not read. It always sits beside words, never alone.
 */
export function SealGlyph({ label = "Verified maker", className }: SealGlyphProps) {
  return (
    <svg
      viewBox="0 0 14 14"
      width={14}
      height={14}
      focusable="false"
      className={cn("seal-glyph", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <circle cx={7} cy={7} r={6} fill="none" stroke="currentColor" strokeWidth={1.25} />
      <circle cx={7} cy={7} r={1.75} fill="currentColor" />
    </svg>
  );
}
