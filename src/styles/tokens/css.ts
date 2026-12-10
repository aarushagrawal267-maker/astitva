/**
 * Renders `tokens.css` from the typed token source. Pure: no file system access, so the
 * vitest can compare the rendered string with the file on disk.
 */
import {
  breakpoints,
  cardTitleSteps,
  containers,
  coreColors,
  easing,
  fluidSize,
  grid,
  groundOverrides,
  lampTypeAdjust,
  motion,
  numeralTracking,
  buttonTracking,
  pieceTitleShortViewport,
  rateTurnDegPerSecond,
  reducedMotionMs,
  rhythm,
  scriptMetrics,
  semanticColors,
  supportingColors,
  themeColors,
  typeScale,
  uiColors,
  type Light,
  type TypeStyle,
} from "./index";

const px = (n: number) => `${n / 16}rem`;
const em = (n: number) => (n === 0 ? "0" : `${n}em`);
const num = (n: number) => `${Math.round(n * 1000) / 1000}`;
const bezier = (e: readonly number[]) => `cubic-bezier(${e.join(", ")})`;

function block(selectors: string | readonly string[], lines: string[], indent = ""): string {
  const sel = (typeof selectors === "string" ? [selectors] : selectors).map((x) => `${indent}${x}`).join(",\n");
  return `${sel} {\n${lines.map((l) => `${indent}  ${l}`).join("\n")}\n${indent}}`;
}

function media(query: string, inner: string): string {
  return `@media ${query} {\n${inner}\n}`;
}

function typeSize(style: TypeStyle, maxOverride?: number): string {
  const size = fluidSize(style.min, maxOverride ?? style.max);
  return style.cap ? `min(${size}, ${style.cap})` : size;
}

function semanticLines(light: Light): string[] {
  return Object.entries(semanticColors).map(([alias, map]) => `--${alias}: var(--${map[light]});`);
}

function typeLines(light: Light): string[] {
  const out: string[] = [];
  for (const [name, s] of Object.entries(typeScale) as [string, TypeStyle][]) {
    const lamp = light === "lamp";
    const isDisplay = name === "display" || name === "threshold";
    const max = lamp && isDisplay ? Math.min(s.max, lampTypeAdjust.displayMax) : undefined;
    const lh = lamp ? s.lineHeight + lampTypeAdjust.lineHeight : s.lineHeight;
    const tracking = lamp && s.lampTracking ? s.tracking + lampTypeAdjust.smallTracking : s.tracking;
    const weight = lamp ? Math.max(s.weight, lampTypeAdjust.minWeight) : s.weight;
    out.push(
      `--type-${name}-size: ${name === "card-title" ? "var(--card-title-size)" : typeSize(s, max)};`,
      `--type-${name}-lh: ${num(lh)};`,
      `--type-${name}-tracking: ${em(Math.round(tracking * 1000) / 1000)};`,
      `--type-${name}-weight: ${weight};`,
    );
  }
  return out;
}

function motionLines(): string[] {
  // Easings are emitted once, by the `@theme static` block (Tailwind writes them to :root).
  const out: string[] = [];
  for (const [name, t] of Object.entries(motion) as [string, { ms: number; maxMs?: number }][]) {
    out.push(`--dur-${name}: ${t.ms}ms;`);
    if (t.maxMs !== undefined) out.push(`--dur-${name}-max: ${t.maxMs}ms;`);
  }
  out.push(`--dur-reduced: ${reducedMotionMs}ms;`, `--rate-turn: ${rateTurnDegPerSecond};`, "--motion-scale: 1;");
  return out;
}

function reducedMotionLines(): string[] {
  const out: string[] = [];
  for (const [name, t] of Object.entries(motion) as [string, { ms: number; maxMs?: number }][]) {
    out.push(`--dur-${name}: var(--dur-reduced);`);
    if (t.maxMs !== undefined) out.push(`--dur-${name}-max: var(--dur-reduced);`);
  }
  out.push("--rate-turn: 0;", "--motion-scale: 0;");
  return out;
}

export function renderTokensCss(): string {
  const parts: string[] = [];
  parts.push(
    "/*\n * GENERATED from src/styles/tokens/index.ts by `pnpm exec tsx src/styles/tokens/build.ts`.\n" +
      " * Do not edit by hand: src/styles/tokens/tokens.test.ts fails when this file drifts.\n" +
      " * Spec: §5.2 colour, §5.3 type, §5.4 grid and spacing, §5.9 / §5B.14 motion.\n */",
  );

  /* Tailwind theme: static values that only exist for utilities. */
  parts.push(
    block("@theme static", [
      "--color-*: initial;",
      "--font-*: initial;",
      "--text-*: initial;",
      "--ease-*: initial;",
      "--spacing: 0.25rem;",
      "--radius-badge: 2px;",
      `--container-text: ${containers.text};`,
      `--container-content: ${px(containers.content)};`,
      `--container-wide: ${px(containers.wide)};`,
      `--breakpoint-sm: ${px(breakpoints.sm)};`,
      `--breakpoint-lg: ${px(breakpoints.lg)};`,
      `--breakpoint-xl: ${px(breakpoints.xl)};`,
      `--breakpoint-2xl: ${px(breakpoints["2xl"])};`,
      ...Object.entries(easing).map(([name, e]) => `--ease-${name}: ${bezier(e)};`),
    ]),
  );

  /* Tailwind theme: aliases resolved at the use site so lamp-light scopes remap them. */
  const inline: string[] = [];
  for (const name of Object.keys(uiColors)) inline.push(`--color-${name}: var(--${name});`);
  for (const name of Object.keys(semanticColors)) inline.push(`--color-${name}: var(--${name});`);
  inline.push(
    '--font-serif: var(--font-newsreader), "Iowan Old Style", Georgia, serif;',
    '--font-sans: var(--font-anek-latin), var(--font-anek-devanagari), Mukta, ui-sans-serif, system-ui, sans-serif;',
    "--font-devanagari: var(--font-tiro-devanagari), var(--font-anek-devanagari), serif;",
    '--font-mono: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;',
  );
  for (const name of Object.keys(typeScale)) {
    inline.push(
      `--text-${name}: var(--type-${name}-size);`,
      `--text-${name}--line-height: var(--type-${name}-lh);`,
      `--text-${name}--letter-spacing: var(--type-${name}-tracking);`,
      `--text-${name}--font-weight: var(--type-${name}-weight);`,
    );
  }
  // Familiar aliases for the running-text sizes; there is deliberately no `text-xs` (nothing below 13 px).
  for (const [alias, style] of [["sm", "small"], ["base", "body"], ["lg", "body-l"]] as const) {
    inline.push(`--text-${alias}: var(--type-${style}-size);`, `--text-${alias}--line-height: var(--type-${style}-lh);`);
  }
  for (const step of Object.keys(rhythm)) inline.push(`--spacing-rhythm-${step}: var(--rhythm-${step});`);
  inline.push("--spacing-gutter: var(--grid-gutter);", "--spacing-margin: var(--grid-margin);");
  parts.push(block("@theme inline", inline));

  /* Material tokens, daylight semantic layer, type, grid, motion. */
  const root: string[] = [];
  for (const [name, hex] of Object.entries(coreColors)) root.push(`--${name}: ${hex};`);
  for (const [name, hex] of Object.entries(supportingColors)) root.push(`--${name}: ${hex};`);
  for (const [name, hex] of Object.entries(themeColors)) root.push(`--${name}: ${hex};`);
  root.push(
    `--tracking-numerals: ${numeralTracking}em;`,
    `--tracking-button: ${buttonTracking}em;`,
    `--lh-indic: ${scriptMetrics.devanagari.lineHeight};`,
    `--lh-odia: ${scriptMetrics.odia.lineHeight};`,
    `--lh-kannada: ${scriptMetrics.kannada.lineHeight};`,
    `--lh-bengali: ${scriptMetrics.bengali.lineHeight};`,
    `--lh-nastaliq: ${scriptMetrics.nastaliq.lineHeight};`,
    `--grid-columns: ${grid.base.columns};`,
    `--grid-gutter: ${grid.base.gutter}px;`,
    `--grid-margin: ${grid.base.margin}px;`,
    ...Object.entries(rhythm).map(([k, v]) => `--rhythm-${k}: ${v.mobile}px;`),
    `--width-content: ${px(containers.content)};`,
    `--width-wide: ${px(containers.wide)};`,
    `--width-text: ${containers.text};`,
    "--focus-width: 2px;",
    "--focus-offset: 4px;",
    "--hairline: 1px;",
    ...motionLines(),
  );
  parts.push(block(":root", root));
  parts.push(block([":root", '[data-light="daylight"]'], [...semanticLines("daylight"), ...typeLines("daylight")]));
  parts.push(block('[data-light="lamp"]', [...semanticLines("lamp"), ...typeLines("lamp")]));
  for (const [ground, map] of Object.entries(groundOverrides)) {
    parts.push(block(`[data-ground="${ground}"]`, Object.entries(map).map(([alias, token]) => `--${alias}: var(--${token});`)));
  }

  /* Card titles step by layout (§5.3); piece titles cap on short viewports. */
  parts.push(block(":root", [`--card-title-size: ${px(cardTitleSteps.twoUp)};`]));
  parts.push(block('html[data-grid="1"]', [`--card-title-size: ${px(cardTitleSteps.oneUp)};`]));
  parts.push(
    media(
      `(min-width: ${px(breakpoints.sm)})`,
      block([":root", "html[data-grid]"], [
        `--grid-columns: ${grid.sm.columns};`,
        `--grid-gutter: ${grid.sm.gutter}px;`,
        `--grid-margin: ${grid.sm.margin}px;`,
        `--card-title-size: ${px(cardTitleSteps.oneUp)};`,
      ], "  "),
    ),
  );
  parts.push(
    media(
      `(min-width: ${px(breakpoints.lg)})`,
      block([":root", "html[data-grid]"], [
        `--grid-columns: ${grid.lg.columns};`,
        `--grid-gutter: ${grid.lg.gutter}px;`,
        `--grid-margin: ${grid.lg.margin}px;`,
        ...Object.entries(rhythm).map(([k, v]) => `--rhythm-${k}: ${v.desktop}px;`),
        `--card-title-size: ${px(cardTitleSteps.desktop)};`,
      ], "  "),
    ),
  );
  parts.push(media(`(min-width: ${px(breakpoints["2xl"])})`, block(":root", [`--grid-margin: ${grid["2xl"].margin}px;`], "  ")));
  const pt = typeScale["piece-title"];
  parts.push(
    media(
      `(max-height: ${pieceTitleShortViewport.maxHeight}px)`,
      block([":root", '[data-light="daylight"]', '[data-light="lamp"]'], [
        `--type-piece-title-size: ${fluidSize(pt.min, pieceTitleShortViewport.max)};`,
      ], "  "),
    ),
  );

  /*
   * One utility per type style: family, size, line height, tracking, weight and wrap together.
   * `@source inline` always generates the base utilities, so class names built at runtime still work.
   */
  parts.push(`@source inline("type-{${Object.keys(typeScale).join(",")}}");`);
  for (const [name, st] of Object.entries(typeScale) as [string, TypeStyle][]) {
    const lines = [
      `font-family: var(--font-${st.family});`,
      `font-size: var(--type-${name}-size);`,
      `line-height: var(--type-${name}-lh);`,
      `letter-spacing: var(--type-${name}-tracking);`,
      `font-weight: var(--type-${name}-weight);`,
      `text-wrap: ${st.wrap};`,
    ];
    if (st.muted) lines.push("color: var(--text-muted);");
    parts.push(block(`@utility type-${name}`, lines));
  }

  /* Calm and reduced motion (§5.9, §4.14): durations resolve to a 120 ms opacity change, distances to 0. */
  parts.push(block('html[data-motion="reduced"]', reducedMotionLines()));
  parts.push(media("(prefers-reduced-motion: reduce)", block("html:not([data-motion])", reducedMotionLines(), "  ")));

  return `${parts.join("\n\n")}\n`;
}
