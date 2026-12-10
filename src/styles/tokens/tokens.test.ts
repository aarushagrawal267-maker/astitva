/**
 * Token tests (§5.2 computed contrast, §19 token-contrast test): every text/ground and non-text pair the
 * design system declares is recomputed from the HEX values; the generated CSS must match the TS source;
 * the type scale keeps its zoom and minimum-size rules; motion tokens match §5.9 / §5B.14.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { contrastRatio, forbiddenPairs, levelFor, nonTextPairs, textPairs, tokenContrast, WCAG } from "./contrast";
import { renderTokensCss } from "./css";
import {
  colorHex,
  colorLinear,
  coreColors,
  easing,
  fluidSize,
  groundOverrides,
  motion,
  semanticColors,
  semanticHex,
  supportingColors,
  themeColors,
  typeScale,
  uiColors,
  type Light,
  type SemanticColor,
  type UiColor,
} from "./index";

const pairName = (p: { fg: string; bg: string }) => `--${p.fg} on --${p.bg}`;

describe("palette (§5.2)", () => {
  it("has exactly the contract HEX values", () => {
    expect(coreColors).toEqual({
      "ivory-lime": "#F3ECDF",
      sandstone: "#D6BF9F",
      teak: "#5B3A24",
      "brass-patina": "#9C7B45",
      wine: "#3B0E24",
      olive: "#625C26",
      marigold: "#F28C28",
      ink: "#1E1719",
    });
    expect(supportingColors).toEqual({
      paper: "#FBF8F2",
      "sandstone-tint": "#E9DDCB",
      "stone-line": "#CDBFAB",
      "stone-strong": "#8A7A66",
      "wine-deep": "#22101A",
      error: "#A12A22",
      success: "#3F5A2A",
    });
    expect(colorHex["shadow-teak"]).toBe("#2A1612");
  });

  it("has the burgundy theme values (CHANGES_DEC10 §1)", () => {
    expect(themeColors).toEqual({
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
    });
  });

  it("keeps --shadow-teak out of the 2D UI", () => {
    expect(Object.keys(uiColors)).not.toContain("shadow-teak");
    expect(readFileSync(fileURLToPath(new URL("./tokens.css", import.meta.url)), "utf8")).not.toContain("shadow-teak");
  });

  it("computes WCAG contrast correctly (sanity: black on white is 21:1)", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  it("exports linear-light colours for 3D", () => {
    expect(colorLinear.paper[0]).toBeGreaterThan(0.9);
    expect(colorLinear["wine-deep"].every((c) => c >= 0 && c < 0.02)).toBe(true);
  });
});

describe("declared text pairings (§5.2 recommended)", () => {
  it.each(textPairs.map((p) => [pairName(p), p] as const))("%s", (_name, p) => {
    const ratio = tokenContrast(p.fg, p.bg);
    expect(Math.abs(ratio - p.specRatio), `computed ${ratio.toFixed(3)} vs spec ${p.specRatio}`).toBeLessThan(0.01);
    expect(ratio).toBeGreaterThanOrEqual(p.min);
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA);
  });
});

describe("declared non-text pairings (§5.2, 3:1)", () => {
  it.each(nonTextPairs.map((p) => [pairName(p), p] as const))("%s", (_name, p) => {
    const ratio = tokenContrast(p.fg, p.bg);
    expect(Math.abs(ratio - p.specRatio), `computed ${ratio.toFixed(3)} vs spec ${p.specRatio}`).toBeLessThan(0.01);
    expect(ratio).toBeGreaterThanOrEqual(WCAG.NON_TEXT);
  });
});

describe("pairings that fail (§5.2) really fail", () => {
  it.each(forbiddenPairs.map((p) => [pairName(p), p] as const))("%s", (_name, p) => {
    const ratio = tokenContrast(p.fg, p.bg);
    expect(Math.abs(ratio - p.specRatio), `computed ${ratio.toFixed(3)} vs spec ${p.specRatio}`).toBeLessThan(0.01);
    expect(ratio).toBeLessThan(p.max);
  });
});

describe("semantic layer: the burgundy theme (CHANGES_DEC10 §1)", () => {
  const lights: Light[] = ["daylight", "lamp"];
  const texts: SemanticColor[] = ["text", "heading", "text-muted", "link", "accent", "accent-hover", "error-text", "success-text"];
  const grounds: SemanticColor[] = ["surface", "surface-raised", "surface-band", "surface-band-strong", "glow", "field-bg"];

  it("the page ground is #390C22 with cream text, gold accents and gold buttons with burgundy text", () => {
    expect(semanticHex("surface", "daylight")).toBe("#390C22");
    expect(semanticHex("text", "daylight")).toBe("#F3E9DA");
    expect(semanticHex("accent", "daylight")).toBe("#C9A24A");
    expect(semanticHex("action-bg", "daylight")).toBe("#C9A24A");
    expect(semanticHex("action-text", "daylight")).toBe("#2A0818");
    expect(semanticHex("field-bg", "daylight")).toBe("#2A0818");
    expect(semanticHex("focus", "daylight")).toBe("#C9A24A");
  });

  it("the lamp band is deeper than the page and glows warmer than its ground", () => {
    expect(semanticHex("surface", "lamp")).toBe("#2A0818");
    const deep = contrastRatio(semanticHex("surface", "lamp"), "#000000");
    expect(deep).toBeLessThan(contrastRatio(semanticHex("surface", "daylight"), "#000000"));
    expect(contrastRatio(semanticHex("glow", "lamp"), "#000000")).toBeGreaterThan(deep);
  });

  it("image plates stay light in both lights, with ink on them", () => {
    for (const light of lights) {
      expect(semanticHex("plate", light)).toBe(uiColors.paper);
      expect(contrastRatio(semanticHex("plate-text", light), semanticHex("plate", light))).toBeGreaterThanOrEqual(WCAG.AAA);
      expect(contrastRatio(semanticHex("plate", light), semanticHex("surface", light))).toBeGreaterThanOrEqual(WCAG.AAA);
    }
  });

  for (const light of lights) {
    for (const t of texts) {
      for (const g of grounds) {
        it(`${light}: --${t} on --${g} meets AA`, () => {
          const ratio = contrastRatio(semanticHex(t, light), semanticHex(g, light));
          expect(ratio).toBeGreaterThanOrEqual(WCAG.AA);
        });
      }
    }
    it(`${light}: --field-text and --field-placeholder on --field-bg meet AA`, () => {
      expect(contrastRatio(semanticHex("field-text", light), semanticHex("field-bg", light))).toBeGreaterThanOrEqual(WCAG.AAA);
      expect(contrastRatio(semanticHex("field-placeholder", light), semanticHex("field-bg", light))).toBeGreaterThanOrEqual(WCAG.AA);
    });
    it(`${light}: --action-text on --action-bg (and its hover) reaches AAA`, () => {
      expect(contrastRatio(semanticHex("action-text", light), semanticHex("action-bg", light))).toBeGreaterThanOrEqual(WCAG.AAA);
      expect(contrastRatio(semanticHex("action-text", light), semanticHex("action-bg-hover", light))).toBeGreaterThanOrEqual(WCAG.AAA);
    });
    it(`${light}: --focus ring reaches 3:1 on every ground; the halo carries it where the ring cannot`, () => {
      for (const g of grounds) {
        const ring = contrastRatio(semanticHex("focus", light), semanticHex(g, light));
        const halo = contrastRatio(semanticHex("focus-halo", light), semanticHex("focus", light));
        expect(Math.max(ring, halo)).toBeGreaterThanOrEqual(WCAG.NON_TEXT);
      }
      expect(contrastRatio(semanticHex("focus", light), semanticHex("surface", light))).toBeGreaterThanOrEqual(WCAG.NON_TEXT);
    });
    it(`${light}: --marker reaches 3:1 on the page ground`, () => {
      expect(contrastRatio(semanticHex("marker", light), semanticHex("surface", light))).toBeGreaterThanOrEqual(WCAG.NON_TEXT);
    });
    it(`${light}: --line-strong, --field-border and --accent-line reach 3:1 on every ground and on the field fill`, () => {
      for (const b of ["line-strong", "field-border", "accent-line"] as const) {
        for (const g of grounds) {
          expect(contrastRatio(semanticHex(b, light), semanticHex(g, light)), `--${b} on --${g}`).toBeGreaterThanOrEqual(WCAG.NON_TEXT);
        }
      }
    });
  }

  it("teak ground (footer, now deep burgundy): text, headings, muted text, link and focus pass", () => {
    const t = groundOverrides.teak;
    const ground = uiColors[t.surface];
    for (const fg of [t.text, t.heading, t.link] as UiColor[]) expect(contrastRatio(uiColors[fg], ground)).toBeGreaterThanOrEqual(WCAG.AAA);
    expect(contrastRatio(uiColors[t["text-muted"]], ground)).toBeGreaterThanOrEqual(WCAG.AA);
    expect(contrastRatio(uiColors[t.focus], ground)).toBeGreaterThanOrEqual(WCAG.NON_TEXT);
  });

  it("no daylight material colour is a text alias on the burgundy page", () => {
    const daylightInks: UiColor[] = ["ink", "teak", "wine", "olive", "error", "success", "brass-patina"];
    for (const alias of ["text", "heading", "text-muted", "link", "accent", "error-text", "success-text", "field-text"] as const) {
      for (const light of lights) expect(daylightInks).not.toContain(semanticColors[alias][light]);
    }
    for (const map of Object.values(semanticColors)) expect(map.lamp).not.toBe("olive");
  });

  it("levels are labelled from the ratio", () => {
    expect(levelFor(15)).toBe("AAA");
    expect(levelFor(5)).toBe("AA");
    expect(levelFor(3.2)).toBe("AA large / UI");
    expect(levelFor(2)).toBe("Fail");
  });
});

describe("type scale (§5.3)", () => {
  it("never goes below 13 px and keeps max/min ≤ 2.5 so text grows at 200% zoom", () => {
    for (const [name, s] of Object.entries(typeScale)) {
      expect(s.min, name).toBeGreaterThanOrEqual(13);
      expect(s.max / s.min, name).toBeLessThanOrEqual(2.5);
    }
  });

  it("builds rem-based fluid clamps", () => {
    expect(fluidSize(48, 96)).toBe("clamp(3rem, 2rem + 4.4444vw, 6rem)");
    expect(fluidSize(13, 13)).toBe("0.8125rem");
  });

  it("matches the §5.3 endpoints", () => {
    expect([typeScale.display.min, typeScale.display.max]).toEqual([48, 96]);
    expect([typeScale.h1.min, typeScale.h1.max]).toEqual([40, 64]);
    expect([typeScale["piece-title"].min, typeScale["piece-title"].max]).toEqual([28, 48]);
    expect([typeScale.h2.min, typeScale.h2.max]).toEqual([32, 44]);
    expect([typeScale.h3.min, typeScale.h3.max]).toEqual([24, 30]);
    expect([typeScale.body.min, typeScale.body.max]).toEqual([16, 17]);
    expect([typeScale.small.min, typeScale.small.max]).toEqual([14, 15]);
    expect([typeScale.label.min, typeScale.label.max]).toEqual([13, 14]);
    expect(typeScale.caption.max).toBe(13);
  });
});

describe("motion tokens (§5.9 = §5B.14)", () => {
  it("has the named durations and easings", () => {
    const ms = Object.fromEntries(Object.entries(motion).map(([k, v]) => [k, v.ms]));
    expect(ms).toMatchObject({
      micro: 120,
      exit: 160,
      ui: 240,
      page: 280,
      "settle-short": 320,
      sheet: 360,
      morph: 360,
      "morph-back": 240,
      reveal: 480,
      settle: 480,
      stage: 480,
      exposure: 600,
      "lamp-warm": 600,
      dissolve: 400,
      "lamp-out": 300,
      "lamp-in": 600,
      "atlas-move": 560,
      cinematic: 800,
      camera: 1000,
    });
    expect(motion["atlas-move"].maxMs).toBe(900);
    expect(motion.cinematic.maxMs).toBe(1200);
    expect(motion.camera.maxMs).toBe(1400);
    expect(easing.out).toEqual([0.22, 1, 0.36, 1]);
    expect(easing["in-out"]).toEqual([0.65, 0, 0.35, 1]);
    expect(easing.in).toEqual([0.55, 0, 1, 0.45]);
    expect(easing.house).toEqual([0.32, 0.08, 0.12, 1]);
    expect(motion.exit.ease).toBe("in");
    expect(motion.morph.ease).toBe("house");
    expect(motion.stage.ease).toBe("in-out");
  });

  it("exits are faster than entrances", () => {
    expect(motion.exit.ms).toBeLessThan(motion.ui.ms);
  });
});

describe("generated CSS", () => {
  const css = readFileSync(fileURLToPath(new URL("./tokens.css", import.meta.url)), "utf8");

  it("tokens.css is up to date with index.ts (run `pnpm exec tsx src/styles/tokens/build.ts`)", () => {
    expect(css).toBe(renderTokensCss());
  });

  it("remaps the semantic layer under [data-light=lamp] and collapses motion under Calm", () => {
    expect(css).toMatch(/:root,\n\[data-light="daylight"\] \{[^}]*--surface: var\(--burgundy\);/);
    expect(css).toMatch(/\[data-light="lamp"\] \{[^}]*--surface: var\(--burgundy-deep\);/);
    expect(css).toMatch(/\[data-light="lamp"\] \{[^}]*--focus: var\(--gold\);/);
    expect(css).toContain("--burgundy: #390C22;");
    expect(css).toMatch(/html\[data-motion="reduced"\] \{[^}]*--dur-reveal: var\(--dur-reduced\);/);
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("--dur-reduced: 120ms;");
  });

  it("defines no prefers-color-scheme dark mode (§5.2)", () => {
    expect(css).not.toContain("prefers-color-scheme");
  });
});
