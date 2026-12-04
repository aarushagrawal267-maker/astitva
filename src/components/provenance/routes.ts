/**
 * Where a typed certificate code is answered (§3.14). Pure; safe on server and client.
 *
 * The register answers at /verify/[code]. The static export (GitHub Pages, next.config.ts) has a page
 * only for the codes in `prerenderedVerifyCodes()` (generateStaticParams); any other code is
 * answered in place on /verify?code=… by the browser, from the same demo content layer.
 */
import { demoCertificateCodes, demoStatusCertificates } from "@/content";
import { formatPublicCode, parsePublicCode } from "@/lib/ids";
import { checkCharFor, formatCode, normaliseCode } from "./code";

const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

/** A well-formed code that is not in the demo register (shown as a sample on /verify). */
export const NOT_FOUND_SAMPLE_CODE = (() => {
  const body = "7QX4M2K9TR3B";
  return formatCode(body + (checkCharFor(body) ?? "0"));
})();

/** A code whose check character is wrong (shown as a sample on /verify). */
export const MISTYPED_SAMPLE_CODE = "7QX4-M2K9-TR3B-Z";

/** The canonical display form a typed code is answered under (the /verify/[code] segment). */
export function verifyTarget(raw: string): string {
  const parsed = parsePublicCode(raw);
  const upper = raw.trim().toUpperCase().replace(/\s+/g, "");
  return parsed.ok ? formatPublicCode(parsed.code) : formatCode(normaliseCode(upper)) || upper;
}

/** Every code with a prerendered /verify/[code] page: the demo register plus the two samples. */
export function prerenderedVerifyCodes(): string[] {
  return [...new Set([...demoCertificateCodes, ...demoStatusCertificates.map((c) => c.code), NOT_FOUND_SAMPLE_CODE, MISTYPED_SAMPLE_CODE])];
}

/** True when /verify/<target> exists: always on a server build, only prerendered codes in the export. */
export function hasVerifyPage(target: string): boolean {
  return !IS_STATIC_EXPORT || prerenderedVerifyCodes().includes(target);
}

/** The app path that answers a typed code (pass it to next/link or the router). */
export function verifyHref(raw: string): string {
  const target = verifyTarget(raw);
  return hasVerifyPage(target) ? `/verify/${encodeURIComponent(target)}` : `/verify?code=${encodeURIComponent(raw.trim())}`;
}
