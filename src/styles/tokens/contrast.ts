/**
 * WCAG 2.x contrast for the §5.2 palette, plus every text/ground pairing the design system declares.
 * The token-contrast test (§19) recomputes each pair from the HEX values in `./index.ts`.
 */
import { hexToSrgb, srgbToLinear, uiColors, type UiColor } from "./index";

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToSrgb(hex).map(srgbToLinear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function tokenContrast(fg: UiColor, bg: UiColor): number {
  return contrastRatio(uiColors[fg], uiColors[bg]);
}

/** Thresholds (§5.2): AA normal text 4.5, AA large text and non-text UI 3, AAA normal text 7. */
export const WCAG = { AA: 4.5, AA_LARGE: 3, NON_TEXT: 3, AAA: 7 } as const;

export interface DeclaredPair {
  fg: UiColor;
  bg: UiColor;
  /** Ratio quoted in §5.2 (two decimals). */
  specRatio: number;
  /** Minimum the pairing must reach for its permitted use. */
  min: number;
  use: string;
}

/** §5.2 "Recommended text pairings". Every one must reach AA (4.5:1) for normal text. */
export const textPairs: readonly DeclaredPair[] = [
  { fg: "ink", bg: "paper", specRatio: 16.62, min: WCAG.AAA, use: "All text" },
  { fg: "ink", bg: "ivory-lime", specRatio: 15.0, min: WCAG.AAA, use: "All text" },
  { fg: "ink", bg: "sandstone-tint", specRatio: 13.15, min: WCAG.AAA, use: "All text" },
  { fg: "ink", bg: "sandstone", specRatio: 9.91, min: WCAG.AAA, use: "All text" },
  { fg: "wine", bg: "paper", specRatio: 15.55, min: WCAG.AAA, use: "Links, text buttons, heading accents" },
  { fg: "wine", bg: "ivory-lime", specRatio: 14.03, min: WCAG.AAA, use: "Links, text buttons, heading accents" },
  { fg: "wine", bg: "sandstone-tint", specRatio: 12.3, min: WCAG.AAA, use: "Links and headings on bands" },
  { fg: "wine", bg: "sandstone", specRatio: 9.27, min: WCAG.AAA, use: "Links and headings on bands" },
  { fg: "teak", bg: "paper", specRatio: 9.55, min: WCAG.AAA, use: "Secondary text, captions, labels" },
  { fg: "teak", bg: "ivory-lime", specRatio: 8.61, min: WCAG.AAA, use: "Secondary text, captions, labels" },
  { fg: "teak", bg: "sandstone-tint", specRatio: 7.55, min: WCAG.AAA, use: "Secondary text, captions, labels" },
  { fg: "teak", bg: "sandstone", specRatio: 5.69, min: WCAG.AA, use: "Secondary text on sandstone bands, 14 px and up" },
  { fg: "olive", bg: "paper", specRatio: 6.44, min: WCAG.AA, use: "Verified Maker badge, tags" },
  { fg: "olive", bg: "ivory-lime", specRatio: 5.81, min: WCAG.AA, use: "Verified Maker badge, tags" },
  { fg: "olive", bg: "sandstone-tint", specRatio: 5.09, min: WCAG.AA, use: "Verified Maker badge, tags" },
  { fg: "ivory-lime", bg: "olive", specRatio: 5.81, min: WCAG.AA, use: "Rare olive-filled tag" },
  { fg: "error", bg: "paper", specRatio: 6.9, min: WCAG.AA, use: "Error text (daylight only)" },
  { fg: "error", bg: "ivory-lime", specRatio: 6.23, min: WCAG.AA, use: "Error text (daylight only)" },
  { fg: "error", bg: "sandstone-tint", specRatio: 5.46, min: WCAG.AA, use: "Error text (daylight only)" },
  { fg: "success", bg: "paper", specRatio: 7.32, min: WCAG.AAA, use: "Confirmation text" },
  { fg: "success", bg: "ivory-lime", specRatio: 6.6, min: WCAG.AA, use: "Confirmation text" },
  { fg: "success", bg: "sandstone-tint", specRatio: 5.79, min: WCAG.AA, use: "Confirmation text" },
  { fg: "ivory-lime", bg: "wine", specRatio: 14.03, min: WCAG.AAA, use: "Primary button label; text on wine panels" },
  { fg: "paper", bg: "wine", specRatio: 15.55, min: WCAG.AAA, use: "Text on wine panels" },
  { fg: "wine", bg: "ivory-lime", specRatio: 14.03, min: WCAG.AAA, use: "Lamp-light primary button label" },
  { fg: "sandstone", bg: "wine", specRatio: 9.27, min: WCAG.AAA, use: "Secondary text on wine panels" },
  { fg: "ivory-lime", bg: "wine-deep", specRatio: 15.45, min: WCAG.AAA, use: "Lamp-light text" },
  { fg: "paper", bg: "wine-deep", specRatio: 17.12, min: WCAG.AAA, use: "Lamp-light text" },
  { fg: "sandstone-tint", bg: "wine-deep", specRatio: 13.54, min: WCAG.AAA, use: "Lamp-light secondary text" },
  { fg: "sandstone", bg: "wine-deep", specRatio: 10.21, min: WCAG.AAA, use: "Lamp-light secondary text" },
  { fg: "marigold", bg: "wine-deep", specRatio: 7.4, min: WCAG.AAA, use: "Active index number in lamp-light" },
  { fg: "marigold", bg: "wine", specRatio: 6.72, min: WCAG.AA, use: "Rare accent text on wine panels" },
  { fg: "ivory-lime", bg: "teak", specRatio: 8.61, min: WCAG.AAA, use: "Footer text" },
  { fg: "sandstone", bg: "teak", specRatio: 5.69, min: WCAG.AA, use: "Footer secondary text" },
  { fg: "ink", bg: "marigold", specRatio: 7.18, min: WCAG.AAA, use: "DEMO badge, in both lights" },
  /* The burgundy theme (CHANGES_DEC10 §1). */
  { fg: "cream", bg: "burgundy", specRatio: 13.99, min: WCAG.AAA, use: "Body text on the page" },
  { fg: "cream-bright", bg: "burgundy", specRatio: 15.49, min: WCAG.AAA, use: "Headings on the page" },
  { fg: "cream-muted", bg: "burgundy", specRatio: 10.13, min: WCAG.AAA, use: "Secondary text, captions, labels" },
  { fg: "gold", bg: "burgundy", specRatio: 7.0, min: WCAG.AA, use: "Links, accents, secondary button label" },
  { fg: "error-light", bg: "burgundy", specRatio: 8.31, min: WCAG.AAA, use: "Error text" },
  { fg: "success-light", bg: "burgundy", specRatio: 10.28, min: WCAG.AAA, use: "Confirmation text" },
  { fg: "cream", bg: "burgundy-raised", specRatio: 12.72, min: WCAG.AAA, use: "Text on cards, bands, dialogs" },
  { fg: "cream-bright", bg: "burgundy-raised", specRatio: 14.08, min: WCAG.AAA, use: "Headings on cards and bands" },
  { fg: "cream-muted", bg: "burgundy-raised", specRatio: 9.21, min: WCAG.AAA, use: "Secondary text on cards and bands" },
  { fg: "gold", bg: "burgundy-raised", specRatio: 6.37, min: WCAG.AA, use: "Links and accents on cards and bands" },
  { fg: "error-light", bg: "burgundy-raised", specRatio: 7.56, min: WCAG.AAA, use: "Error text on bands" },
  { fg: "success-light", bg: "burgundy-raised", specRatio: 9.35, min: WCAG.AAA, use: "Confirmation text on bands" },
  { fg: "cream", bg: "burgundy-deep", specRatio: 15.25, min: WCAG.AAA, use: "Lamp band, footer, form field values" },
  { fg: "cream-bright", bg: "burgundy-deep", specRatio: 16.88, min: WCAG.AAA, use: "Headings in the lamp band and footer" },
  { fg: "cream-muted", bg: "burgundy-deep", specRatio: 11.04, min: WCAG.AAA, use: "Placeholders; secondary text in the lamp band" },
  { fg: "gold", bg: "burgundy-deep", specRatio: 7.63, min: WCAG.AAA, use: "Links in the lamp band and footer" },
  { fg: "error-light", bg: "burgundy-deep", specRatio: 9.06, min: WCAG.AAA, use: "Error text in the lamp band" },
  { fg: "success-light", bg: "burgundy-deep", specRatio: 11.21, min: WCAG.AAA, use: "Confirmation text in the lamp band" },
  { fg: "cream", bg: "burgundy-glow", specRatio: 12.01, min: WCAG.AAA, use: "Text at the peak of the lamp glow" },
  { fg: "cream-muted", bg: "burgundy-glow", specRatio: 8.69, min: WCAG.AAA, use: "Secondary text at the peak of the lamp glow" },
  { fg: "gold", bg: "burgundy-glow", specRatio: 6.01, min: WCAG.AA, use: "Links at the peak of the lamp glow" },
  { fg: "burgundy-deep", bg: "gold", specRatio: 7.63, min: WCAG.AAA, use: "Primary button label" },
  { fg: "burgundy-deep", bg: "gold-bright", specRatio: 9.35, min: WCAG.AAA, use: "Primary button label, hover" },
];

/** §5.2 "Non-text pairings" (component boundaries, icons, focus indicators): 3:1 required. */
export const nonTextPairs: readonly DeclaredPair[] = [
  { fg: "wine", bg: "ivory-lime", specRatio: 14.03, min: WCAG.NON_TEXT, use: "Focus ring and active markers in daylight" },
  { fg: "wine", bg: "paper", specRatio: 15.55, min: WCAG.NON_TEXT, use: "Focus ring and active markers in daylight" },
  { fg: "marigold", bg: "wine-deep", specRatio: 7.4, min: WCAG.NON_TEXT, use: "Focus ring and marker in lamp-light" },
  { fg: "marigold", bg: "wine", specRatio: 6.72, min: WCAG.NON_TEXT, use: "Focus ring and marker in lamp-light" },
  { fg: "marigold", bg: "teak", specRatio: 4.12, min: WCAG.NON_TEXT, use: "Focus ring in the footer" },
  { fg: "brass-patina", bg: "paper", specRatio: 3.71, min: WCAG.NON_TEXT, use: "Icons 20 px+, progress line, active hairline" },
  { fg: "brass-patina", bg: "ivory-lime", specRatio: 3.35, min: WCAG.NON_TEXT, use: "Icons 20 px+, progress line, active hairline" },
  { fg: "brass-patina", bg: "wine", specRatio: 4.18, min: WCAG.NON_TEXT, use: "Lamp-light control outlines, hairlines" },
  { fg: "brass-patina", bg: "wine-deep", specRatio: 4.61, min: WCAG.NON_TEXT, use: "Lamp-light control outlines, hairlines" },
  { fg: "stone-strong", bg: "paper", specRatio: 3.92, min: WCAG.NON_TEXT, use: "Input borders, inactive icons" },
  { fg: "stone-strong", bg: "ivory-lime", specRatio: 3.54, min: WCAG.NON_TEXT, use: "Input borders, inactive icons" },
  { fg: "stone-strong", bg: "sandstone-tint", specRatio: 3.1, min: WCAG.NON_TEXT, use: "Input borders, inactive icons" },
  { fg: "stone-strong", bg: "wine", specRatio: 3.97, min: WCAG.NON_TEXT, use: "UI boundaries in lamp-light" },
  { fg: "stone-strong", bg: "wine-deep", specRatio: 4.37, min: WCAG.NON_TEXT, use: "UI boundaries in lamp-light" },
  /* The burgundy theme (CHANGES_DEC10 §1). */
  { fg: "gold", bg: "burgundy", specRatio: 7.0, min: WCAG.NON_TEXT, use: "Focus ring, markers, secondary button outline" },
  { fg: "gold", bg: "burgundy-raised", specRatio: 6.37, min: WCAG.NON_TEXT, use: "Focus ring on cards and bands" },
  { fg: "gold", bg: "burgundy-deep", specRatio: 7.63, min: WCAG.NON_TEXT, use: "Focus ring on fields and in the lamp band" },
  { fg: "brass-patina", bg: "burgundy", specRatio: 4.27, min: WCAG.NON_TEXT, use: "Field and checkbox borders" },
  { fg: "brass-patina", bg: "burgundy-raised", specRatio: 3.88, min: WCAG.NON_TEXT, use: "Field borders on bands" },
  { fg: "brass-patina", bg: "burgundy-deep", specRatio: 4.65, min: WCAG.NON_TEXT, use: "Field borders against the field fill" },
];

/**
 * §5.2 "Pairings that fail". Recorded so the test proves they really fail: nobody may "rescue" one
 * of these by quoting a passing number. `max` is the ceiling the pairing stays under.
 */
export const forbiddenPairs: readonly (Omit<DeclaredPair, "min"> & { max: number })[] = [
  { fg: "marigold", bg: "paper", specRatio: 2.32, max: WCAG.NON_TEXT, use: "Never text; never the only state cue on daylight" },
  { fg: "marigold", bg: "ivory-lime", specRatio: 2.09, max: WCAG.NON_TEXT, use: "Never text; never the only state cue on daylight" },
  { fg: "ivory-lime", bg: "marigold", specRatio: 2.09, max: WCAG.NON_TEXT, use: "DEMO badge is always ink on marigold" },
  { fg: "brass-patina", bg: "sandstone-tint", specRatio: 2.94, max: WCAG.NON_TEXT, use: "Decorative hairline only" },
  { fg: "brass-patina", bg: "sandstone", specRatio: 2.22, max: WCAG.NON_TEXT, use: "Decorative hairline only" },
  { fg: "brass-patina", bg: "teak", specRatio: 2.57, max: WCAG.NON_TEXT, use: "Decorative hairline only" },
  { fg: "olive", bg: "sandstone", specRatio: 3.84, max: WCAG.AA, use: "Move the tag to paper or sandstone-tint" },
  { fg: "olive", bg: "wine", specRatio: 2.42, max: WCAG.NON_TEXT, use: "Olive never appears in lamp-light" },
  { fg: "olive", bg: "wine-deep", specRatio: 2.66, max: WCAG.NON_TEXT, use: "Olive never appears in lamp-light" },
  { fg: "teak", bg: "wine", specRatio: 1.63, max: WCAG.NON_TEXT, use: "Decorative lamp-light divider only" },
  { fg: "teak", bg: "wine-deep", specRatio: 1.79, max: WCAG.NON_TEXT, use: "Decorative lamp-light divider only" },
  { fg: "stone-strong", bg: "sandstone", specRatio: 2.34, max: WCAG.NON_TEXT, use: "Inputs never sit on sandstone bands" },
  { fg: "stone-line", bg: "paper", specRatio: 1.7, max: WCAG.NON_TEXT, use: "Decorative dividers only" },
  { fg: "stone-line", bg: "ivory-lime", specRatio: 1.54, max: WCAG.NON_TEXT, use: "Decorative dividers only" },
  { fg: "sandstone", bg: "ivory-lime", specRatio: 1.51, max: WCAG.NON_TEXT, use: "Surface change never conveys state alone" },
  { fg: "paper", bg: "ivory-lime", specRatio: 1.11, max: WCAG.NON_TEXT, use: "Surface change never conveys state alone" },
  /* The burgundy theme: daylight colours that must not be used as text on the burgundy page. */
  { fg: "ink", bg: "burgundy", specRatio: 1.05, max: WCAG.NON_TEXT, use: "Never text on the page; ink is for light plates only" },
  { fg: "teak", bg: "burgundy", specRatio: 1.66, max: WCAG.NON_TEXT, use: "Use --text-muted on the page" },
  { fg: "wine", bg: "burgundy", specRatio: 1.02, max: WCAG.NON_TEXT, use: "Use --accent / --link on the page" },
  { fg: "error", bg: "burgundy", specRatio: 2.3, max: WCAG.NON_TEXT, use: "Use --error-text on the page" },
  { fg: "olive", bg: "burgundy", specRatio: 2.46, max: WCAG.NON_TEXT, use: "Verified badge is gold on the page" },
  { fg: "gold-hairline", bg: "burgundy", specRatio: 1.94, max: WCAG.NON_TEXT, use: "Decorative hairline only; never a control boundary" },
  { fg: "burgundy-deep", bg: "burgundy", specRatio: 1.09, max: WCAG.NON_TEXT, use: "The field fill never marks the field alone: --field-border does" },
];

/** WCAG level label for a ratio as normal text. */
export function levelFor(ratio: number): "AAA" | "AA" | "AA large / UI" | "Fail" {
  if (ratio >= WCAG.AAA) return "AAA";
  if (ratio >= WCAG.AA) return "AA";
  if (ratio >= WCAG.AA_LARGE) return "AA large / UI";
  return "Fail";
}
