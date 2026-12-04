/**
 * A name or word in its own script (§5.3, §5B.13, §5B.16): name plates, craft names, glosses.
 *
 * - `lang` (BCP 47) and `attribution` are required: every mark has an owner (§5.1 principle 9).
 * - Until a native reader has reviewed the string (`reviewed`), only the Latin form renders.
 * - The original comes first in the DOM and is never smaller than its translation or romanisation.
 * - Native script is never tracked, uppercased, italicised or synthesised; line boxes are reserved per
 *   script (base.css :lang rules) and the size is scaled per script (`--script-scale`).
 * - Romanised names are roman, upright and `translate="no"`, with no `lang` switch.
 */
import type { ElementType } from "react";
import { cn } from "@/lib/cn";

/** Scripts written right to left among the house's native hands (Nastaliq for Urdu and Kashmiri). */
const RTL_SCRIPTS = new Set(["arab", "aran", "hebr", "syrc", "thaa", "nkoo", "adlm", "rohg"]);
const RTL_DEFAULT_LANGS = new Set(["ar", "fa", "ur", "ks", "ps", "sd", "ug", "he", "yi", "dv"]);

/** Loose BCP 47 shape check: language, optional script, region and variants (RFC 5646 well-formedness). */
const BCP47 = /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-(?:[A-Z]{2}|\d{3}))?(?:-(?:[a-zA-Z\d]{5,8}|\d[a-zA-Z\d]{3}))*$/;

export function isBcp47(tag: string): boolean {
  return BCP47.test(tag);
}

/** Text direction for a BCP 47 tag: an explicit script subtag wins, then the language's default script. */
export function directionFor(tag: string): "ltr" | "rtl" {
  const [language = "", ...rest] = tag.split("-");
  const script = rest.find((part) => /^[A-Za-z]{4}$/.test(part));
  if (script) return RTL_SCRIPTS.has(script.toLowerCase()) ? "rtl" : "ltr";
  return RTL_DEFAULT_LANGS.has(language.toLowerCase()) ? "rtl" : "ltr";
}

export interface NativeNameProps {
  /** The string in its own script, exactly as the maker writes it. */
  text: string;
  /** BCP 47 tag of `text`, e.g. "hi", "or", "ur", "ks-Arab", "ks-Deva". */
  lang: string;
  /**
   * Whose mark this is: a named maker, district, language or tradition, e.g.
   * "Odia, as written by [Maker]" or "Hindi: the house name". Rendered as data and, when
   * `showAttribution` is set, as a caption.
   */
  attribution: string;
  /** Has a native reader reviewed the string? If not, only `latin` renders (§5B.16). */
  reviewed: boolean;
  /** The romanised or English form shown beside (or instead of) the original. */
  latin?: string;
  /** inline: original then Latin on one line. stacked: original above, Latin below (name plates). */
  layout?: "inline" | "stacked";
  showAttribution?: boolean;
  as?: ElementType;
  className?: string;
}

export function NativeName({
  text,
  lang,
  attribution,
  reviewed,
  latin,
  layout = "inline",
  showAttribution = false,
  as,
  className,
}: NativeNameProps) {
  const Tag: ElementType = as ?? "span";
  const valid = isBcp47(lang) && attribution.trim().length > 0;
  if (!valid && process.env.NODE_ENV !== "production") {
    throw new Error(`NativeName needs a well-formed BCP 47 lang and an attribution (got lang="${lang}").`);
  }
  const showOriginal = valid && reviewed && text.trim().length > 0;
  if (!showOriginal && !latin) return null;

  const stacked = layout === "stacked";
  return (
    <Tag className={cn("native-name", className)} data-layout={layout} data-attribution={attribution}>
      {showOriginal ? (
        <bdi lang={lang} dir={directionFor(lang)} className="native-name-original script-text">
          {text}
        </bdi>
      ) : null}
      {showOriginal && latin && !stacked ? " " : null}
      {latin ? (
        <span translate="no" className="native-name-latin">
          {latin}
        </span>
      ) : null}
      {showAttribution ? <span className="native-name-attribution">{attribution}</span> : null}
    </Tag>
  );
}
