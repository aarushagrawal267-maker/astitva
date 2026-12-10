/**
 * House faces (§5.3, §6.6). Launch ships free faces only (founder decision #25):
 * - House serif: Newsreader (display and long-read), upright only and the weight axis only: the
 *   italic files (~147 KB) and the optical-size axis were dropped for page weight (perf review).
 * - House sans: Anek Latin, with Anek Devanagari for Devanagari in UI text (fallback Mukta).
 * - Native hand for the tagline and Devanagari name plates: Tiro Devanagari Hindi.
 *
 * next/font downloads these at build time and self-hosts them; the browser never calls Google.
 * Only the sans is preloaded (§6.6). The serif and native faces load on use; a page whose opener is
 * type-led (Home) preloads its own display / tagline subset. Metric-matched fallbacks keep font CLS
 * near zero; Android, which has no Times New Roman for next/font's serif fallback, gets a Noto Serif
 * face scaled to Newsreader ("Newsreader Android Fallback", src/app/globals.css). `font-synthesis: none`
 * is set globally in src/styles/base.css.
 */
import { Anek_Devanagari, Anek_Latin, Newsreader, Tiro_Devanagari_Hindi } from "next/font/google";

export const serif = Newsreader({
  subsets: ["latin", "latin-ext"],
  // Upright only. The weight axis stays variable: display type uses 350, between the static weights.
  style: ["normal"],
  display: "swap",
  preload: false,
  variable: "--font-newsreader",
  fallback: ["Newsreader Android Fallback", "Iowan Old Style", "Georgia", "serif"],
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
