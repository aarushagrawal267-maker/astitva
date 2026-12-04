/**
 * House faces (§5.3, §6.6). Launch ships free faces only (founder decision #25):
 * - House serif: Newsreader (display and long-read), with the optical-size axis.
 * - House sans: Anek Latin, with Anek Devanagari for Devanagari in UI text (fallback Mukta).
 * - Native hand for the tagline and Devanagari name plates: Tiro Devanagari Hindi.
 *
 * next/font downloads these at build time and self-hosts them; the browser never calls Google.
 * Only the sans is preloaded (§6.6). The serif and native faces load on use; a page whose opener is
 * type-led (Home) preloads its own display / tagline subset. Metric-matched fallbacks keep font CLS
 * near zero. `font-synthesis: none` is set globally in src/styles/base.css.
 */
import { Anek_Devanagari, Anek_Latin, Newsreader, Tiro_Devanagari_Hindi } from "next/font/google";

export const serif = Newsreader({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
  preload: false,
  variable: "--font-newsreader",
  fallback: ["Iowan Old Style", "Georgia", "serif"],
});

export const sans = Anek_Latin({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: true,
  variable: "--font-anek-latin",
  fallback: ["Mukta", "system-ui", "sans-serif"],
});

export const sansDevanagari = Anek_Devanagari({
  subsets: ["devanagari"],
  display: "swap",
  preload: false,
  variable: "--font-anek-devanagari",
  fallback: ["Mukta", "sans-serif"],
});

export const devanagariHand = Tiro_Devanagari_Hindi({
  weight: "400",
  subsets: ["devanagari"],
  display: "swap",
  preload: false,
  variable: "--font-tiro-devanagari",
  fallback: ["serif"],
});

/** Class names that declare every font CSS variable; applied to <html>. */
export const fontVariables = [serif.variable, sans.variable, sansDevanagari.variable, devanagariHand.variable].join(" ");
