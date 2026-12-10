/**
 * ASTITVA design tokens: the single source of truth (spec §5.2, §5.3, §5.4, §5.9, §5B.13, §5B.14).
 *
 * Every HEX value, type metric, spacing step and motion token lives here once.
 * - `tokens.css` is generated from this file (`pnpm exec tsx src/styles/tokens/build.ts`)
 *   and a vitest asserts the file on disk matches, so CSS and TS cannot drift.
 * - The 3D layer (§6.9) imports the typed export (`colorHex`, `colorLinear`, `motion`, `easing`)
 *   for the canvas clear colour, loading screen, contact-shadow tint and camera tween.
 *
 * Components never reference a material token directly; they use the semantic aliases
 * (`--surface`, `--text`, `--action-bg` …), remapped by `[data-light="lamp"]` scopes.
 *
 * Theme (docs/build/CHANGES_DEC10.md §1, 10 Dec 2026): the whole site is set on deep burgundy with
 * cream text, antique-gold accents and gold hairlines. The default light (still keyed "daylight" so
 * existing `data-light="daylight"` scopes keep working) is the burgundy page; "lamp" is the deeper
 * burgundy band with a warm glow. Image plates stay light (`--plate`: paper) so pieces read clearly.
 */

/* ------------------------------------------------------------------ colour */

/** Core tokens: the contract names (§5.2). */
export const coreColors = {
  "ivory-lime": "#F3ECDF",
  sandstone: "#D6BF9F",
  teak: "#5B3A24",
  "brass-patina": "#9C7B45",
  wine: "#3B0E24",
  olive: "#625C26",
  marigold: "#F28C28",
  ink: "#1E1719",
} as const;

/** Supporting tints and shades (§5.2). */
export const supportingColors = {
  paper: "#FBF8F2",
  "sandstone-tint": "#E9DDCB",
  "stone-line": "#CDBFAB",
  "stone-strong": "#8A7A66",
  "wine-deep": "#22101A",
  error: "#A12A22",
  success: "#3F5A2A",
} as const;

/**
 * 3D-only tokens. Never emitted to CSS and never used in 2D UI (§5.2).
 * `shadow-teak` is provisional ("about #2A1612"); the final value is measured on the physical set.
 */
export const threeOnlyColors = {
  "shadow-teak": "#2A1612",
} as const;

/**
 * The burgundy theme (CHANGES_DEC10 §1). Ground #390C22, raised #45122B, deep bands and fields #2A0818;
 * cream text, muted cream secondary text, antique gold from the logo for accents, buttons and focus.
 * `gold-hairline` is gold at about 35% on the ground (decorative dividers); `burgundy-glow` is the peak of
 * the lamp band's warm glow, so text on the brightest point of the band is tested too.
 */
export const themeColors = {
  burgundy: "#390C22",
  "burgundy-raised": "#45122B",
  "burgundy-deep": "#2A0818",
  "burgundy-glow": "#4A1A1C",
  cream: "#F3E9DA",
  "cream-bright": "#FBF5EA",
  "cream-muted": "#D9C6B0",
  gold: "#C9A24A",
  "gold-bright": "#D8B565",
  "gold-hairline": "#6B4130",
  "error-light": "#F2A296",
  "success-light": "#B9D39A",
} as const;

export const uiColors = { ...coreColors, ...supportingColors, ...themeColors } as const;
export const colorHex = { ...uiColors, ...threeOnlyColors } as const;

export type CoreColor = keyof typeof coreColors;
export type SupportingColor = keyof typeof supportingColors;
export type ThemeColor = keyof typeof themeColors;
export type UiColor = keyof typeof uiColors;
export type ColorToken = keyof typeof colorHex;

/** The two lights of the house (§5.1 principle 7). */
export type Light = "daylight" | "lamp";

/**
 * Semantic layer (§5.2 "Semantic layer", §5.2.1, §5.8, §5.12), re-set for the burgundy theme.
 * - ground: `surface` (the page), `surface-raised` (cards, dialogs, sheets, toasts), `surface-band`
 *   (the `sandstone` Section tone), `surface-band-strong`, `glow` (the lamp band's warm peak).
 * - text: `text` (body), `heading`, `text-muted` (secondary), `link`, `accent` (gold), `error-text`, `success-text`.
 * - lines: `line` (gold hairline, decorative), `line-strong` (3:1 control boundaries), `accent-line` (full gold).
 * - fields: `field-bg`, `field-text`, `field-placeholder`, `field-border`.
 * - buttons: `action-bg` / `action-bg-hover` (gold) with `action-text` (burgundy).
 * - focus: `focus` (gold ring) and `focus-halo`; `marker` (active state).
 * - plates: `plate` / `plate-text` stay light in both lights so pieces read clearly.
 */
export const semanticColors = {
  surface: { daylight: "burgundy", lamp: "burgundy-deep" },
  "surface-raised": { daylight: "burgundy-raised", lamp: "burgundy" },
  "surface-band": { daylight: "burgundy-raised", lamp: "burgundy" },
  "surface-band-strong": { daylight: "burgundy-deep", lamp: "burgundy" },
  glow: { daylight: "burgundy-raised", lamp: "burgundy-glow" },
  text: { daylight: "cream", lamp: "cream" },
  heading: { daylight: "cream-bright", lamp: "cream-bright" },
  "text-muted": { daylight: "cream-muted", lamp: "cream-muted" },
  accent: { daylight: "gold", lamp: "gold" },
  "accent-hover": { daylight: "gold-bright", lamp: "gold-bright" },
  "error-text": { daylight: "error-light", lamp: "error-light" },
  "success-text": { daylight: "success-light", lamp: "success-light" },
  line: { daylight: "gold-hairline", lamp: "gold-hairline" },
  "line-strong": { daylight: "brass-patina", lamp: "brass-patina" },
  "accent-line": { daylight: "gold", lamp: "gold" },
  "action-bg": { daylight: "gold", lamp: "gold" },
  "action-text": { daylight: "burgundy-deep", lamp: "burgundy-deep" },
  "action-bg-hover": { daylight: "gold-bright", lamp: "gold-bright" },
  link: { daylight: "gold", lamp: "gold" },
  "field-bg": { daylight: "burgundy-deep", lamp: "burgundy" },
  "field-text": { daylight: "cream", lamp: "cream" },
  "field-placeholder": { daylight: "cream-muted", lamp: "cream-muted" },
  "field-border": { daylight: "brass-patina", lamp: "brass-patina" },
  focus: { daylight: "gold", lamp: "gold" },
  "focus-halo": { daylight: "burgundy-deep", lamp: "burgundy-deep" },
  marker: { daylight: "gold", lamp: "marigold" },
  plate: { daylight: "paper", lamp: "paper" },
  "plate-text": { daylight: "ink", lamp: "ink" },
} as const satisfies Record<string, Record<Light, UiColor>>;

export type SemanticColor = keyof typeof semanticColors;

/**
 * Ground overrides for focus rings and text on other grounds (§5.12 "Focus rings by ground").
 * `data-ground="teak"` is the footer (the name is kept; in the burgundy theme it is the deep burgundy
 * band with gold hairlines); `data-ground="photo"` is any control sitting on photography.
 */
export const groundOverrides = {
  teak: {
    surface: "burgundy-deep",
    text: "cream",
    heading: "cream-bright",
    "text-muted": "cream-muted",
    link: "gold",
    line: "gold-hairline",
    focus: "gold",
    "focus-halo": "burgundy",
    marker: "gold",
  },
  photo: {
    focus: "marigold",
    "focus-halo": "wine-deep",
  },
} as const satisfies Record<string, Partial<Record<SemanticColor, UiColor>>>;

/* -------------------------------------------------------------- typography */

/** Viewport range the fluid type scale interpolates over (px). */
export const fluidRange = { minViewport: 360, maxViewport: 1440 } as const;

export type TypeFamily = "serif" | "sans";

export interface TypeStyle {
  family: TypeFamily;
  /** Size at the mobile endpoint, px. */
  min: number;
  /** Size at the desktop endpoint, px. */
  max: number;
  lineHeight: number;
  /** em */
  tracking: number;
  weight: number;
  /** Optional extra cap on the clamp, CSS length (Display: 9.5svh). */
  cap?: string;
  /** Headings balance, running text pretty (§5.3 rules). */
  wrap: "balance" | "pretty";
  /** Small styles get +0.01em tracking in lamp-light (§5.3 lamp compensations). */
  lampTracking?: boolean;
  /** Label and Caption are set in `--text-muted` (muted cream). */
  muted?: boolean;
}

/**
 * The §5.3 type scale (plus the §5B.13 Threshold role). px endpoints; every ratio max/min ≤ 2.5
 * so text keeps growing at 200% zoom. Nothing is below 13 px.
 */
export const typeScale = {
  threshold: { family: "serif", min: 48, max: 96, lineHeight: 1.0, tracking: -0.02, weight: 400, cap: "9.5svh", wrap: "balance" },
  display: { family: "serif", min: 48, max: 96, lineHeight: 1.0, tracking: -0.02, weight: 350, cap: "9.5svh", wrap: "balance" },
  h1: { family: "serif", min: 40, max: 64, lineHeight: 1.05, tracking: -0.015, weight: 400, wrap: "balance" },
  "piece-title": { family: "serif", min: 28, max: 48, lineHeight: 1.08, tracking: -0.01, weight: 400, wrap: "balance" },
  h2: { family: "serif", min: 32, max: 44, lineHeight: 1.1, tracking: -0.01, weight: 400, wrap: "balance" },
  h3: { family: "serif", min: 24, max: 30, lineHeight: 1.2, tracking: 0, weight: 400, wrap: "balance" },
  "card-title": { family: "serif", min: 18, max: 22, lineHeight: 1.22, tracking: 0, weight: 400, wrap: "balance" },
  h4: { family: "sans", min: 18, max: 20, lineHeight: 1.3, tracking: 0, weight: 500, wrap: "balance" },
  "body-l": { family: "serif", min: 18, max: 20, lineHeight: 1.6, tracking: 0, weight: 400, wrap: "pretty" },
  body: { family: "sans", min: 16, max: 17, lineHeight: 1.58, tracking: 0, weight: 400, wrap: "pretty" },
  small: { family: "sans", min: 14, max: 15, lineHeight: 1.5, tracking: 0, weight: 400, wrap: "pretty", lampTracking: true },
  label: { family: "sans", min: 13, max: 14, lineHeight: 1.3, tracking: 0.01, weight: 500, wrap: "balance", lampTracking: true, muted: true },
  caption: { family: "sans", min: 13, max: 13, lineHeight: 1.42, tracking: 0.01, weight: 400, wrap: "pretty", lampTracking: true, muted: true },
} as const satisfies Record<string, TypeStyle>;

export type TypeStyleName = keyof typeof typeScale;

/** Lamp-light compensations (§5.3): +0.04 line height, +0.01em tracking at 15 px and below, Display ≤ 80 px, no Light weights. */
export const lampTypeAdjust = { lineHeight: 0.04, smallTracking: 0.01, displayMax: 80, minWeight: 400 } as const;

/** Card titles step by layout rather than viewport (§5.3): 18 two-up mobile, 20 one-up, 22 desktop. */
export const cardTitleSteps = { twoUp: 18, oneUp: 20, desktop: 22 } as const;

/** Piece title is capped at 40 px below 900 px viewport height (§5.3). */
export const pieceTitleShortViewport = { maxHeight: 899, max: 40 } as const;

/** Native-script metrics by language (§5.3, §5B.13). Scale is relative to the surrounding text. */
export const scriptMetrics = {
  devanagari: { scale: 1.1, lineHeight: 1.7, langs: ["hi", "mr", "ne", "sa", "mai", "bho", "kok", "doi", "ks-Deva"] },
  odia: { scale: 1.12, lineHeight: 1.8, langs: ["or"] },
  kannada: { scale: 1.08, lineHeight: 1.75, langs: ["kn"] },
  bengali: { scale: 1.08, lineHeight: 1.75, langs: ["bn", "as"] },
  nastaliq: { scale: 1.25, lineHeight: 2.1, langs: ["ur", "ks", "ks-Arab"] },
} as const;

/** Numeral tracking for tabular lining figures (§5.3). */
export const numeralTracking = 0.02;
/** Button label tracking (§5.8). */
export const buttonTracking = 0.04;

/**
 * Builds the fluid `clamp()` for a type style. Uses rem for both bounds and the intercept so
 * user font-size settings and zoom are honoured (the vw term alone never scales with zoom).
 */
export function fluidSize(min: number, max: number, range = fluidRange): string {
  const rem = (px: number) => `${round(px / 16, 4)}rem`;
  if (min === max) return rem(min);
  const slope = (max - min) / (range.maxViewport - range.minViewport);
  const intercept = min - slope * range.minViewport;
  return `clamp(${rem(min)}, ${rem(intercept)} + ${round(slope * 100, 4)}vw, ${rem(max)})`;
}

/* --------------------------------------------------------- spacing & grid */

/** 4 px base spacing scale (§5.4). Tailwind's `--spacing: 0.25rem` maps p-1 … p-48 onto it. */
export const spacingScale = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192] as const;

/** Section rhythm (§5.4): mobile 48/64/96, desktop (≥1024) 96/128/192; one 192 silence per page. */
export const rhythm = {
  1: { mobile: 48, desktop: 96 },
  2: { mobile: 64, desktop: 128 },
  3: { mobile: 96, desktop: 192 },
} as const;

/** Breakpoints (§5.4, §5.11), px. `sidenote` is where sidenotes move into columns 10–12. */
export const breakpoints = { sm: 640, lg: 1024, sidenote: 1180, xl: 1280, "2xl": 1536 } as const;

/**
 * Grid by breakpoint: columns, gutter and outer margin, px. The page system (RESTRUCTURE_PLAN §3):
 * 24 px gutter everywhere; side margins 24 (mobile) / 48 (tablet) / 80 (desktop); max page width 1440 px
 * (the 1280 px content track plus two 80 px margins).
 */
export const grid = {
  base: { columns: 4, gutter: 24, margin: 24 },
  sm: { columns: 8, gutter: 24, margin: 48 },
  lg: { columns: 12, gutter: 24, margin: 80 },
  "2xl": { columns: 12, gutter: 24, margin: 80 },
} as const;

/** Page widths (§5.4). The text track is always capped at 66ch. */
export const containers = { text: "66ch", content: 1280, wide: 1600 } as const;

/* ------------------------------------------------------------------ motion */

/** Cubic-bezier control points (§5.9, §5B.14). Arrays are directly usable by Motion and the 3D tween. */
export const easing = {
  out: [0.22, 1, 0.36, 1],
  "in-out": [0.65, 0, 0.35, 1],
  in: [0.55, 0, 1, 0.45],
  house: [0.32, 0.08, 0.12, 1],
  linear: [0, 0, 1, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export type EasingName = keyof typeof easing;

export interface MotionToken {
  /** Duration in ms (for ranges, the shortest). */
  ms: number;
  /** Longest duration for distance-scaled tokens. */
  maxMs?: number;
  ease: EasingName;
  use: string;
}

/** Motion tokens (§5.9 table, identical to §5B.14). */
export const motion = {
  micro: { ms: 120, ease: "out", use: "Hover colour, press, toggles, currency numerals" },
  exit: { ms: 160, ease: "in", use: "Anything closing; result-set swaps" },
  ui: { ms: 240, ease: "out", use: "Menus, tabs, toasts, image fade-in after decode, header states" },
  page: { ms: 280, ease: "out", use: "Root page fade-in" },
  "settle-short": { ms: 320, ease: "out", use: "Photograph-to-poster dissolve in the 3D tab" },
  sheet: { ms: 360, ease: "out", use: "Drawers, bottom sheets, Atlas folio, Expand" },
  morph: { ms: 360, ease: "house", use: "Shared-element morphs (card to piece); back 240 ms" },
  "morph-back": { ms: 240, ease: "house", use: "Back morph (v1.1, desktop)" },
  reveal: { ms: 480, ease: "out", use: "Below-fold text blocks (opacity + 16 px), editorial only" },
  settle: { ms: 480, ease: "out", use: "Poster-to-model crossfade, room panels, seal" },
  stage: { ms: 480, ease: "in-out", use: "Registered stage crossfades on craft pages" },
  exposure: { ms: 600, ease: "out", use: "Editorial chapter images (at most 2 per page)" },
  "lamp-warm": { ms: 600, ease: "in-out", use: "Home hero, first visit only" },
  dissolve: { ms: 400, ease: "in-out", use: "Viewing Room jumps of 3 or more stops (120 ms under Calm)" },
  "lamp-out": { ms: 300, ease: "in-out", use: "Lamp pool hand-off, outgoing" },
  "lamp-in": { ms: 600, ease: "in-out", use: "Lamp pool hand-off, incoming" },
  "atlas-move": { ms: 560, maxMs: 900, ease: "in-out", use: "2D map moves on the Atlas, by distance" },
  cinematic: { ms: 800, maxMs: 1200, ease: "in-out", use: "Signature sequences, line draws" },
  camera: { ms: 1000, maxMs: 1400, ease: "in-out", use: "Viewing Room travel between adjacent stops, by distance" },
  "camera-turn-piece": { ms: 400, ease: "in-out", use: "Turn buttons and Reset on the piece page" },
  "camera-turn-room": { ms: 600, ease: "in-out", use: "Turn buttons and Reset in the room" },
} as const satisfies Record<string, MotionToken>;

export type MotionTokenName = keyof typeof motion;

/** Auto-rotate rate (§5.9 `rate-turn`), degrees per second, linear. */
export const rateTurnDegPerSecond = 11;

/** Calm / reduced: every duration resolves to 0 or a 120 ms opacity change (§5.9). */
export const reducedMotionMs = 120;

/** Lamp-down / lamp-up page transitions (§5.9 page transitions). */
export const lampTransition = {
  down: { layerMs: 280, contentMs: 360 },
  up: { layerMs: 200, contentMs: 320 },
} as const;

/* ------------------------------------------------------------ 3D helpers */

/** HEX → [r, g, b] in 0..1 sRGB (gamma-encoded). */
export function hexToSrgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m || m[1] === undefined) throw new Error(`Invalid HEX colour: ${hex}`);
  const n = Number.parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** sRGB channel (0..1) → linear-light (the WCAG 2.x / IEC 61966-2-1 transfer function). */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Linear-light RGB triplets for three.js (`new Color().setRGB(...colorLinear.wine)` in a linear working space). */
export const colorLinear = Object.fromEntries(
  Object.entries(colorHex).map(([k, v]) => [k, hexToSrgb(v).map((c) => round(srgbToLinear(c), 6)) as [number, number, number]]),
) as unknown as Record<ColorToken, readonly [number, number, number]>;

/** Resolves a semantic alias to its HEX value for a light. */
export function semanticHex(alias: SemanticColor, light: Light): string {
  return uiColors[semanticColors[alias][light]];
}

function round(n: number, places: number): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}
