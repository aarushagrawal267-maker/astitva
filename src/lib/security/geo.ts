/**
 * Geo hint for the default display currency (§6.2 "Edge middleware: ... geo hint for default
 * currency", §6.5). The country comes from the platform's edge header (Vercel or Cloudflare); it is
 * never stored server-side. When the visitor has no currency cookie yet, the proxy sets one on the
 * first HTML response, so the inline head script (§6.14) shows the right price before first paint
 * on static pages. The currency switcher overwrites it; an explicit choice always wins.
 */

/** Must match CURRENCY_COOKIE in src/lib/preferences/head-script.ts (asserted in tests). */
export const CURRENCY_COOKIE_NAME = "astitva_cur";

export const DISPLAY_CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"] as const;
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];

// Euro area members (Bulgaria joined on 1 January 2026).
const EURO_AREA = new Set([
  "AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES",
]);

const COUNTRY_RE = /^[A-Z]{2}$/;

/** ISO 3166-1 alpha-2 country from edge headers, or null (unknown, Tor "T1", "XX"). */
export function countryFromHeaders(headers: Headers): string | null {
  const raw = (headers.get("x-vercel-ip-country") ?? headers.get("cf-ipcountry") ?? "").trim().toUpperCase();
  if (!COUNTRY_RE.test(raw) || raw === "XX" || raw === "T1") return null;
  return raw;
}

/** Default display currency for a country, or null to keep the house default (INR). */
export function defaultCurrencyFor(country: string | null): DisplayCurrency | null {
  if (!country) return null;
  if (country === "IN") return "INR";
  if (country === "US") return "USD";
  if (country === "GB") return "GBP";
  if (country === "AE") return "AED";
  if (EURO_AREA.has(country)) return "EUR";
  return null;
}
