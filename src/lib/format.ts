/**
 * Display formatting for dates, numbers, dimensions, weights and editions
 * (spec §5.4 numbers, §6.5 i18n, §3.4 details, §5B "Numbers").
 *
 * Pure and isomorphic (server and client). Rules:
 * - The house locale is en-IN and the house time zone is Asia/Kolkata. Always
 *   pass an explicit `timeZone` for a customer-facing time (for example the
 *   reservation hold expiry) so server and client render the same string.
 * - Lengths are stored in millimetres and weights in grams (§8.5, §8.18);
 *   conversions here use integer arithmetic so output never shows float noise.
 * - Digit grouping is done here, not by Intl, so INR always groups en-IN style
 *   (₹1,25,000) whatever the runtime's ICU data.
 */

export const DEFAULT_LOCALE = "en-IN";
export const HOUSE_TIME_ZONE = "Asia/Kolkata";

export type DateInput = Date | string | number;
export type Grouping = "indian" | "international";

/** U+2212 MINUS SIGN, used for negative amounts in display text. */
export const MINUS_SIGN = "−";
/** U+2013 EN DASH, used for ranges ("6–9 weeks"). */
export const EN_DASH = "–";
/** U+00D7 MULTIPLICATION SIGN, used between dimensions. */
export const TIMES = "×";

/**
 * Groups a string of ASCII digits. `indian`: last three digits, then pairs
 * (12,34,56,789); `international`: threes (123,456,789).
 */
export function groupDigits(digits: string, grouping: Grouping = "indian"): string {
  if (!/^\d+$/.test(digits)) throw new RangeError(`groupDigits expects ASCII digits, got "${digits}"`);
  if (digits.length <= 3) return digits;
  const head = digits.slice(0, -3);
  const tail = digits.slice(-3);
  const size = grouping === "indian" ? 2 : 3;
  const groups: string[] = [];
  for (let end = head.length; end > 0; end -= size) groups.unshift(head.slice(Math.max(0, end - size), end));
  return `${groups.join(",")},${tail}`;
}

/** Formats an integer with grouping (en-IN by default): 125000 → "1,25,000". */
export function formatInteger(value: number | bigint, grouping: Grouping = "indian"): string {
  if (typeof value === "number" && !Number.isSafeInteger(value)) {
    throw new RangeError(`formatInteger expects a safe integer, got ${value}`);
  }
  const big = BigInt(value);
  const negative = big < 0n;
  const grouped = groupDigits((negative ? -big : big).toString(), grouping);
  return negative ? `${MINUS_SIGN}${grouped}` : grouped;
}

/** Converts a date input to a valid Date or throws RangeError. */
export function toDate(input: DateInput): Date {
  const date = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${String(input)}`);
  return date;
}

export type DateStyle = "long" | "medium" | "short";
export type DateFormatOptions = { style?: DateStyle; timeZone?: string; locale?: string };

/** "4 December 2026" (long, default), "4 Dec 2026" (medium), "04/12/26" (short). */
export function formatDate(input: DateInput, options: DateFormatOptions = {}): string {
  const { style = "long", timeZone = HOUSE_TIME_ZONE, locale = DEFAULT_LOCALE } = options;
  return new Intl.DateTimeFormat(locale, { dateStyle: style, timeZone }).format(toDate(input));
}

/** "December 2026" — used in "made <Month YYYY>" invoice lines (§11.7). */
export function formatMonthYear(input: DateInput, options: Omit<DateFormatOptions, "style"> = {}): string {
  const { timeZone = HOUSE_TIME_ZONE, locale = DEFAULT_LOCALE } = options;
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone }).format(toDate(input));
}

/** "6:45 pm" in the given zone (house zone by default). */
export function formatTime(input: DateInput, options: Omit<DateFormatOptions, "style"> = {}): string {
  const { timeZone = HOUSE_TIME_ZONE, locale = DEFAULT_LOCALE } = options;
  return new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone }).format(toDate(input));
}

/** Short zone name at that instant, e.g. "IST", "GMT", "GMT+4". */
export function formatTimeZoneName(
  input: DateInput,
  timeZone: string = HOUSE_TIME_ZONE,
  locale: string = DEFAULT_LOCALE,
): string {
  const parts = new Intl.DateTimeFormat(locale, { timeZoneName: "short", timeZone }).formatToParts(
    toDate(input),
  );
  return parts.find((part) => part.type === "timeZoneName")?.value ?? timeZone;
}

/**
 * "4 December 2026, 6:45 pm IST". `showZone` (default true) appends the zone,
 * as hold-expiry copy requires ("Held for you until [time] ([zone])").
 */
export function formatDateTime(
  input: DateInput,
  options: DateFormatOptions & { showZone?: boolean } = {},
): string {
  const { showZone = true, style = "long", timeZone = HOUSE_TIME_ZONE, locale = DEFAULT_LOCALE } = options;
  const date = toDate(input);
  const text = `${formatDate(date, { style, timeZone, locale })}, ${formatTime(date, { timeZone, locale })}`;
  return showZone ? `${text} ${formatTimeZoneName(date, timeZone, locale)}` : text;
}

/** Calendar date in a zone as "YYYY-MM-DD" (for `<input type="date">`, ISO date fields). */
export function formatIsoDate(input: DateInput, timeZone: string = HOUSE_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).formatToParts(toDate(input));
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

// ---------------------------------------------------------------------------
// Lengths, dimensions, weights
// ---------------------------------------------------------------------------

export type LengthUnit = "cm" | "in";
export type WeightSystem = "metric" | "imperial";

function assertNonNegativeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new RangeError(`${label} must be a non-negative integer, got ${value}`);
}

/** Integer division rounding half up (non-negative operands). */
function divHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/** Renders tenths ("345" tenths → "34.5", "340" → "34"). */
function tenthsToText(tenths: bigint): string {
  const whole = tenths / 10n;
  const fraction = tenths % 10n;
  return fraction === 0n ? whole.toString() : `${whole}.${fraction}`;
}

/** A length in the given unit, one decimal at most, without the unit: 345 mm → "34.5" (cm), "13.6" (in). */
export function lengthValue(mm: number, unit: LengthUnit): string {
  assertNonNegativeInteger(mm, "Length (mm)");
  // cm: mm is already tenths of a centimetre. in: tenths = mm × 10 / 25.4 = mm × 100 / 254.
  const tenths = unit === "cm" ? BigInt(mm) : divHalfUp(BigInt(mm) * 100n, 254n);
  return tenthsToText(tenths);
}

/** "34.5 cm" or "13.6 in". */
export function formatLength(mm: number, unit: LengthUnit = "cm"): string {
  return `${lengthValue(mm, unit)} ${unit}`;
}

export type DimensionsMm = { widthMm?: number | null; depthMm?: number | null; heightMm?: number | null };

/**
 * "W 26 × D 18 × H 34 cm". Missing axes are skipped ("H 34 cm" for a card
 * detail line). Returns "" when no axis is given.
 */
export function formatDimensions(dimensions: DimensionsMm, unit: LengthUnit = "cm"): string {
  const axes: [string, number | null | undefined][] = [
    ["W", dimensions.widthMm],
    ["D", dimensions.depthMm],
    ["H", dimensions.heightMm],
  ];
  const parts = axes
    .filter((axis): axis is [string, number] => axis[1] !== undefined && axis[1] !== null)
    .map(([label, mm]) => `${label} ${lengthValue(mm, unit)}`);
  return parts.length === 0 ? "" : `${parts.join(` ${TIMES} `)} ${unit}`;
}

/** "W 26 × H 34 cm (W 10.2 × H 13.4 in)" — both systems, as on piece details (§3.4). */
export function formatDimensionsBoth(dimensions: DimensionsMm): string {
  const cm = formatDimensions(dimensions, "cm");
  return cm === "" ? "" : `${cm} (${formatDimensions(dimensions, "in")})`;
}

const GRAMS_PER_OUNCE_NANO = 28_349_523_125n; // 28.349523125 g, × 10^9

/**
 * Metric: "850 g" below 1 kg, else kilograms with up to two decimals ("1.25 kg").
 * Imperial: "13.4 oz" below one pound, else "1 lb 14 oz" (nearest ounce).
 */
export function formatWeight(grams: number, system: WeightSystem = "metric"): string {
  assertNonNegativeInteger(grams, "Weight (g)");
  const g = BigInt(grams);
  if (system === "metric") {
    if (g < 1000n) return `${formatInteger(g)} g`;
    const hundredths = divHalfUp(g, 10n); // kg × 100
    const whole = hundredths / 100n;
    const fraction = (hundredths % 100n).toString().padStart(2, "0").replace(/0+$/, "");
    return `${formatInteger(whole)}${fraction ? `.${fraction}` : ""} kg`;
  }
  const nano = g * 1_000_000_000n;
  const ozTenths = divHalfUp(nano * 10n, GRAMS_PER_OUNCE_NANO);
  // Below one pound once rounded (453 g reads "1 lb", not "16 oz").
  if (ozTenths < 160n) return `${tenthsToText(ozTenths)} oz`;
  const totalOunces = divHalfUp(nano, GRAMS_PER_OUNCE_NANO);
  const pounds = totalOunces / 16n;
  const ounces = totalOunces % 16n;
  return ounces === 0n ? `${pounds} lb` : `${pounds} lb ${ounces} oz`;
}

// ---------------------------------------------------------------------------
// Editions and durations
// ---------------------------------------------------------------------------

/**
 * Edition number. `label`: "No. 07 of 25" (§5B Numbers); `fraction`: "07 / 25"
 * (Commission Letter). Numbers pad to the width of the edition size, minimum 2.
 */
export function formatEdition(number: number, of: number, style: "label" | "fraction" = "label"): string {
  if (!Number.isSafeInteger(of) || of < 1)
    throw new RangeError(`Edition size must be a positive integer, got ${of}`);
  if (!Number.isSafeInteger(number) || number < 1 || number > of) {
    throw new RangeError(`Edition number must be between 1 and ${of}, got ${number}`);
  }
  const width = Math.max(2, String(of).length);
  const n = String(number).padStart(width, "0");
  const total = String(of).padStart(width, "0");
  return style === "label" ? `No. ${n} of ${total}` : `${n} / ${total}`;
}

/**
 * A making or arrival window from day counts: under 14 days → "5–8 days";
 * otherwise weeks, rounding the start down and the end up ("6–9 weeks").
 * Equal ends collapse ("6 weeks", "1 day").
 */
export function formatDayRange(minDays: number, maxDays: number): string {
  assertNonNegativeInteger(minDays, "minDays");
  assertNonNegativeInteger(maxDays, "maxDays");
  if (maxDays < minDays) throw new RangeError(`maxDays (${maxDays}) is below minDays (${minDays})`);
  const render = (low: number, high: number, unit: "day" | "week"): string => {
    const label = high === 1 ? unit : `${unit}s`;
    return low === high ? `${high} ${label}` : `${low}${EN_DASH}${high} ${label}`;
  };
  if (maxDays < 14) return render(minDays, maxDays, "day");
  return render(Math.max(1, Math.floor(minDays / 7)), Math.ceil(maxDays / 7), "week");
}
