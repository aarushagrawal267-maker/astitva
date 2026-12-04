/**
 * URL slugs for crafts, regions, artisans, products, collections, journal
 * posts and scene environments (spec §2, §8). Pure and isomorphic.
 *
 * A slug is lowercase ASCII letters and digits joined by single hyphens,
 * at most 80 characters: "kashmir-papier-mache", "dhokra-bastar".
 * Diacritics are folded ("mâché" → "mache"). Text in Indic or other scripts
 * has no ASCII form here, so `slugify` returns "" for it and the caller must
 * supply a romanised name (romanised names are the house convention, §5.4).
 */

export const SLUG_MAX_LENGTH = 80;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const LIGATURES: Record<string, string> = {
  ß: "ss",
  æ: "ae",
  œ: "oe",
  ø: "o",
  đ: "d",
  ð: "d",
  þ: "th",
  ł: "l",
  ı: "i",
};

/**
 * Builds a slug from a title. Ampersands become "and", apostrophes are
 * dropped ("Maker's" → "makers"), everything else that is not a letter or
 * digit becomes a hyphen. Long results are cut at a hyphen boundary where
 * possible so a word is not split.
 */
export function slugify(input: string, maxLength: number = SLUG_MAX_LENGTH): string {
  if (!Number.isSafeInteger(maxLength) || maxLength < 1)
    throw new RangeError(`maxLength must be a positive integer, got ${maxLength}`);
  const folded = input
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[ßæœøđðþłı]/g, (char) => LIGATURES[char] as string)
    .replace(/&/g, " and ")
    .replace(/['‘’ʼ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (folded.length <= maxLength) return folded;
  const cut = folded.slice(0, maxLength);
  const lastHyphen = cut.lastIndexOf("-");
  const trimmed = folded[maxLength] === "-" ? cut : lastHyphen > 0 ? cut.slice(0, lastHyphen) : cut;
  return trimmed.replace(/-+$/, "");
}

/** True for a well-formed slug of at most `SLUG_MAX_LENGTH` characters. */
export function isValidSlug(value: string): boolean {
  return value.length > 0 && value.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(value);
}

/**
 * Returns `base` or the first free "base-2", "base-3", … according to
 * `isTaken` (usually a repository lookup). The suffix fits within the
 * maximum length by shortening the base. Gives up after `maxAttempts`.
 * A unique index must still back the column; this only picks a candidate.
 */
export async function uniqueSlug(
  base: string,
  isTaken: (candidate: string) => boolean | Promise<boolean>,
  maxAttempts = 1000,
): Promise<string> {
  if (!isValidSlug(base)) throw new RangeError(`Not a valid slug: "${base}"`);
  if (!(await isTaken(base))) return base;
  for (let n = 2; n <= maxAttempts; n += 1) {
    const suffix = `-${n}`;
    const stem =
      base.length + suffix.length > SLUG_MAX_LENGTH
        ? base.slice(0, SLUG_MAX_LENGTH - suffix.length).replace(/-+$/, "")
        : base;
    const candidate = `${stem}${suffix}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new Error(`No free slug for "${base}" after ${maxAttempts} attempts`);
}
