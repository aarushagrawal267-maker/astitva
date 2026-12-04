/**
 * Money (spec §8.1, §9.1, §11.2, §11.12). Pure and isomorphic.
 *
 * - An amount is an integer count of minor units plus an ISO 4217 code and
 *   never travels without it: `{ amountMinor: 1250000, currency: "INR" }`.
 *   `amountMinor` is a JS safe integer (the JSON API shape, §9.1); DB `bigint`
 *   values are converted with `money()` / `moneyFromMinor()`, and every
 *   multiplication or division runs in BigInt. No floating point anywhere.
 * - Rounding is explicit. The house rule is half-up per line in minor units
 *   (§11.2); for negative amounts (refunds, credit notes) "half-up" means half
 *   away from zero, so a refund rounds symmetrically with its charge.
 * - Rates: tax, discount, deposit and buffer rates are basis points (`…Bps`,
 *   1 bps = 0.01 %). FX rates are exact decimals with 8 places, matching
 *   `numeric(18,8)` (CurrencyRate.rate, Order.fxRateToInr), held as an integer
 *   scaled by 10^8 (`FxRate.scaled`).
 */
import { MINUS_SIGN, groupDigits } from "./format";

// ---------------------------------------------------------------------------
// Currencies
// ---------------------------------------------------------------------------

/** ISO 4217 minor-unit exponents for the currencies the platform knows. */
export const CURRENCY_EXPONENTS = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  AED: 2,
  AUD: 2,
  CAD: 2,
  CHF: 2,
  HKD: 2,
  NZD: 2,
  QAR: 2,
  SAR: 2,
  SGD: 2,
  JPY: 0,
  KRW: 0,
  BHD: 3,
  KWD: 3,
  OMR: 3,
} as const satisfies Record<string, 0 | 2 | 3>;

export type CurrencyCode = keyof typeof CURRENCY_EXPONENTS;

/** Display and charge currencies at launch (§11.12). */
export const LAUNCH_CURRENCIES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
] as const satisfies readonly CurrencyCode[];
export type LaunchCurrency = (typeof LAUNCH_CURRENCIES)[number];

export const BASE_CURRENCY = "INR" satisfies CurrencyCode;

export const SUPPORTED_CURRENCIES = Object.keys(CURRENCY_EXPONENTS) as CurrencyCode[];

/** Prefix symbols. Currencies without one render as "CODE 1,250.00". */
const CURRENCY_SYMBOLS: Partial<Record<CurrencyCode, string>> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
};

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && Object.hasOwn(CURRENCY_EXPONENTS, value);
}

export function isLaunchCurrency(value: unknown): value is LaunchCurrency {
  return typeof value === "string" && (LAUNCH_CURRENCIES as readonly string[]).includes(value);
}

/** Parses a code (case-insensitive, trimmed) or throws RangeError. */
export function parseCurrencyCode(value: string): CurrencyCode {
  const code = value.trim().toUpperCase();
  if (!isCurrencyCode(code)) throw new RangeError(`Unsupported currency: "${value}"`);
  return code;
}

/** Number of minor-unit digits (INR 2, JPY 0, KWD 3). */
export function currencyExponent(currency: CurrencyCode): number {
  return CURRENCY_EXPONENTS[currency];
}

function minorFactor(currency: CurrencyCode): bigint {
  return 10n ** BigInt(currencyExponent(currency));
}

// ---------------------------------------------------------------------------
// Money values
// ---------------------------------------------------------------------------

export type Money = { readonly amountMinor: number; readonly currency: CurrencyCode };

/** Integer-like input: a safe integer, a bigint (Prisma BigInt) or an integer string. */
export type MinorInput = number | bigint | string;

function toBigIntMinor(value: MinorInput): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value))
      throw new RangeError(`Minor amount must be a safe integer, got ${value}`);
    return BigInt(value);
  }
  if (!/^-?\d+$/.test(value.trim()))
    throw new RangeError(`Minor amount must be an integer string, got "${value}"`);
  return BigInt(value.trim());
}

function fromBigIntMinor(value: bigint, currency: CurrencyCode): Money {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError(`Minor amount ${value} exceeds the safe integer range`);
  }
  // Normalise -0 to 0.
  return Object.freeze({ amountMinor: Number(value) + 0, currency });
}

/** Builds a Money value from minor units. Throws on non-integers or unsafe magnitudes. */
export function money(amountMinor: MinorInput, currency: CurrencyCode): Money {
  if (!isCurrencyCode(currency)) throw new RangeError(`Unsupported currency: "${String(currency)}"`);
  return fromBigIntMinor(toBigIntMinor(amountMinor), currency);
}

/** Alias of `money()` that reads well at DB boundaries: `moneyFromMinor(row.totalMinor, row.currency)`. */
export function moneyFromMinor(amountMinor: MinorInput, currency: string): Money {
  return money(amountMinor, parseCurrencyCode(currency));
}

export function zeroMoney(currency: CurrencyCode): Money {
  return money(0, currency);
}

/** The amount as BigInt (for Prisma `bigint` columns). */
export function toBigInt(value: Money): bigint {
  return BigInt(value.amountMinor);
}

export function isMoney(value: unknown): value is Money {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { amountMinor?: unknown; currency?: unknown };
  return Number.isSafeInteger(candidate.amountMinor) && isCurrencyCode(candidate.currency);
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) throw new RangeError(`Currency mismatch: ${a.currency} and ${b.currency}`);
}

export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return fromBigIntMinor(toBigInt(a) + toBigInt(b), a.currency);
}

export function subtractMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return fromBigIntMinor(toBigInt(a) - toBigInt(b), a.currency);
}

/** Sums amounts of one currency; the currency is required so an empty list has one. */
export function sumMoney(values: readonly Money[], currency: CurrencyCode): Money {
  let total = 0n;
  for (const value of values) {
    if (value.currency !== currency)
      throw new RangeError(`Currency mismatch: ${value.currency} in a ${currency} sum`);
    total += toBigInt(value);
  }
  return fromBigIntMinor(total, currency);
}

export function negateMoney(value: Money): Money {
  return fromBigIntMinor(-toBigInt(value), value.currency);
}

export function absMoney(value: Money): Money {
  return value.amountMinor < 0 ? negateMoney(value) : value;
}

/** Multiplies by an integer quantity (line total = unit price × quantity). */
export function multiplyMoney(value: Money, quantity: number | bigint): Money {
  if (typeof quantity === "number" && !Number.isSafeInteger(quantity)) {
    throw new RangeError(`Quantity must be an integer, got ${quantity}`);
  }
  return fromBigIntMinor(toBigInt(value) * BigInt(quantity), value.currency);
}

/** -1, 0 or 1. Throws on different currencies. */
export function compareMoney(a: Money, b: Money): -1 | 0 | 1 {
  assertSameCurrency(a, b);
  return a.amountMinor < b.amountMinor ? -1 : a.amountMinor > b.amountMinor ? 1 : 0;
}

/** Equal amount and currency (no throw on different currencies). */
export function moneyEquals(a: Money, b: Money): boolean {
  return a.currency === b.currency && a.amountMinor === b.amountMinor;
}

export function isZeroMoney(value: Money): boolean {
  return value.amountMinor === 0;
}

export function isNegativeMoney(value: Money): boolean {
  return value.amountMinor < 0;
}

export function minMoney(a: Money, b: Money): Money {
  return compareMoney(a, b) <= 0 ? a : b;
}

export function maxMoney(a: Money, b: Money): Money {
  return compareMoney(a, b) >= 0 ? a : b;
}

// ---------------------------------------------------------------------------
// Rounding
// ---------------------------------------------------------------------------

/**
 * HALF_UP: half away from zero (the house rule). HALF_EVEN: banker's.
 * UP: away from zero. DOWN: toward zero. CEILING / FLOOR: toward ±infinity.
 */
export const ROUNDING_MODES = ["HALF_UP", "HALF_EVEN", "UP", "DOWN", "CEILING", "FLOOR"] as const;
export type RoundingMode = (typeof ROUNDING_MODES)[number];

/** Exact integer division `numerator / denominator` rounded by `mode`. */
export function divideRounded(
  numerator: bigint,
  denominator: bigint,
  mode: RoundingMode = "HALF_UP",
): bigint {
  if (denominator === 0n) throw new RangeError("Division by zero");
  if (denominator < 0n) {
    numerator = -numerator;
    denominator = -denominator;
  }
  const quotient = numerator / denominator; // truncates toward zero
  const remainder = numerator % denominator;
  if (remainder === 0n) return quotient;
  const sign = numerator < 0n ? -1n : 1n;
  const twiceRemainder = (remainder < 0n ? -remainder : remainder) * 2n;
  switch (mode) {
    case "DOWN":
      return quotient;
    case "UP":
      return quotient + sign;
    case "FLOOR":
      return sign < 0n ? quotient - 1n : quotient;
    case "CEILING":
      return sign > 0n ? quotient + 1n : quotient;
    case "HALF_UP":
      return twiceRemainder >= denominator ? quotient + sign : quotient;
    case "HALF_EVEN":
      if (twiceRemainder > denominator) return quotient + sign;
      if (twiceRemainder < denominator) return quotient;
      return quotient % 2n === 0n ? quotient : quotient + sign;
  }
}

/** Rounds an amount to a multiple of `incrementMinor` (e.g. 100 = whole units). */
export function roundToIncrement(
  value: Money,
  incrementMinor: number,
  mode: RoundingMode = "HALF_UP",
): Money {
  if (!Number.isSafeInteger(incrementMinor) || incrementMinor < 1) {
    throw new RangeError(`incrementMinor must be a positive integer, got ${incrementMinor}`);
  }
  const increment = BigInt(incrementMinor);
  return fromBigIntMinor(divideRounded(toBigInt(value), increment, mode) * increment, value.currency);
}

// ---------------------------------------------------------------------------
// Basis points, discounts, deposits, allocation
// ---------------------------------------------------------------------------

export const BPS_DENOMINATOR = 10_000;

function assertBps(bps: number, label = "bps", max = BPS_DENOMINATOR): void {
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > max) {
    throw new RangeError(`${label} must be an integer between 0 and ${max}, got ${bps}`);
  }
}

/** `value × bps / 10000`, rounded (default half-up). bps may exceed 10000 (e.g. 11800 for ×1.18). */
export function applyBps(value: Money, bps: number, mode: RoundingMode = "HALF_UP"): Money {
  assertBps(bps, "bps", Number.MAX_SAFE_INTEGER);
  return fromBigIntMinor(
    divideRounded(toBigInt(value) * BigInt(bps), BigInt(BPS_DENOMINATOR), mode),
    value.currency,
  );
}

/**
 * Splits `value` into `[part, rest]` where part = value × bps / 10000 (half-up)
 * and rest = value − part, so the two always sum exactly. Used for deposit /
 * balance (§11.5) and discount / remainder.
 */
export function splitByBps(
  value: Money,
  bps: number,
  mode: RoundingMode = "HALF_UP",
): [part: Money, rest: Money] {
  assertBps(bps);
  const part = applyBps(value, bps, mode);
  return [part, subtractMoney(value, part)];
}

/**
 * Allocates `value` across integer weights with the largest-remainder method:
 * the parts always sum exactly to `value`; leftover minor units go to the
 * largest fractional remainders, ties to the earlier index. Negative values
 * allocate their magnitude and negate. Weights must be non-negative integers
 * with a positive sum.
 */
export function allocateMoney(value: Money, weights: readonly (number | bigint)[]): Money[] {
  if (weights.length === 0) throw new RangeError("allocateMoney needs at least one weight");
  const big = weights.map((weight) => {
    if (typeof weight === "number" && !Number.isSafeInteger(weight)) {
      throw new RangeError(`Weights must be integers, got ${weight}`);
    }
    const w = BigInt(weight);
    if (w < 0n) throw new RangeError(`Weights must be non-negative, got ${w}`);
    return w;
  });
  const total = big.reduce((acc, w) => acc + w, 0n);
  if (total === 0n) throw new RangeError("Weights must not all be zero");

  const amount = toBigInt(value);
  const negative = amount < 0n;
  const magnitude = negative ? -amount : amount;
  const shares = big.map((w) => magnitude * w);
  const parts = shares.map((share) => share / total);
  let leftover = magnitude - parts.reduce((acc, part) => acc + part, 0n);
  const order = shares
    .map((share, index) => ({ index, remainder: share % total }))
    .sort((a, b) => (a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1));
  for (const { index } of order) {
    if (leftover === 0n) break;
    parts[index] = (parts[index] as bigint) + 1n;
    leftover -= 1n;
  }
  return parts.map((part) => fromBigIntMinor(negative ? -part : part, value.currency));
}

/** Splits `value` into `count` near-equal parts (earlier parts take the extra units). */
export function allocateEvenly(value: Money, count: number): Money[] {
  if (!Number.isSafeInteger(count) || count < 1)
    throw new RangeError(`count must be a positive integer, got ${count}`);
  return allocateMoney(
    value,
    Array.from({ length: count }, () => 1),
  );
}

// ---------------------------------------------------------------------------
// Tax (GST-inclusive domestic prices, §11.2 step 6)
// ---------------------------------------------------------------------------

export type PlaceOfSupply = "INTRA_STATE" | "INTER_STATE";

export type InclusiveTaxBreakdown = {
  /** Taxable value (gross minus every tax component). */
  taxable: Money;
  cgst: Money;
  sgst: Money;
  igst: Money;
  cess: Money;
  /** cgst + sgst + igst + cess. */
  totalTax: Money;
};

/**
 * Extracts the tax embedded in a GST-inclusive line amount:
 * tax = gross × rate / (10000 + rate), half-up per component.
 *
 * Intra-state: CGST and SGST are each half the GST rate and are computed as
 * equal amounts; inter-state: IGST at the full rate. Cess (`cessBps`, from
 * TaxRate) is its own component. The taxable value is the remainder, so
 * taxable + components equals gross exactly (invoice lines sum to the total).
 * No rate is hard-coded here: callers pass the Finance-entered TaxRate.
 */
export function extractInclusiveGst(
  gross: Money,
  rateBps: number,
  placeOfSupply: PlaceOfSupply,
  cessBps = 0,
  mode: RoundingMode = "HALF_UP",
): InclusiveTaxBreakdown {
  assertBps(rateBps, "rateBps");
  assertBps(cessBps, "cessBps");
  const amount = toBigInt(gross);
  const divisor = BigInt(BPS_DENOMINATOR + rateBps + cessBps);
  const zero = 0n;
  let cgst = zero;
  let sgst = zero;
  let igst = zero;
  if (placeOfSupply === "INTRA_STATE") {
    cgst = divideRounded(amount * BigInt(rateBps), divisor * 2n, mode);
    sgst = cgst;
  } else {
    igst = divideRounded(amount * BigInt(rateBps), divisor, mode);
  }
  const cess = divideRounded(amount * BigInt(cessBps), divisor, mode);
  const totalTax = cgst + sgst + igst + cess;
  const c = gross.currency;
  return {
    taxable: fromBigIntMinor(amount - totalTax, c),
    cgst: fromBigIntMinor(cgst, c),
    sgst: fromBigIntMinor(sgst, c),
    igst: fromBigIntMinor(igst, c),
    cess: fromBigIntMinor(cess, c),
    totalTax: fromBigIntMinor(totalTax, c),
  };
}

/** Single-rate inclusive extraction: `{ net, tax }` with net + tax = gross. */
export function extractInclusiveTax(
  gross: Money,
  rateBps: number,
  mode: RoundingMode = "HALF_UP",
): { net: Money; tax: Money } {
  const breakdown = extractInclusiveGst(gross, rateBps, "INTER_STATE", 0, mode);
  return { net: breakdown.taxable, tax: breakdown.totalTax };
}

/** Tax on a tax-exclusive amount: `{ tax, gross }` with gross = net + tax. */
export function addExclusiveTax(
  net: Money,
  rateBps: number,
  mode: RoundingMode = "HALF_UP",
): { tax: Money; gross: Money } {
  assertBps(rateBps, "rateBps");
  const tax = applyBps(net, rateBps, mode);
  return { tax, gross: addMoney(net, tax) };
}

// ---------------------------------------------------------------------------
// FX (§11.2 step 5, locked rates)
// ---------------------------------------------------------------------------

export const FX_RATE_DECIMALS = 8;
export const FX_RATE_SCALE = 10n ** BigInt(FX_RATE_DECIMALS);

/**
 * An exact exchange rate: units of the target currency per ONE unit (major)
 * of the source currency, scaled by 10^8 (`numeric(18,8)`). CurrencyRate rows
 * are INR-based (`baseCurrency` INR), so `rate` there converts INR → quote.
 */
export type FxRate = { readonly scaled: bigint };

/** Decimal input from the DB: a string, or a Prisma Decimal (anything with `toFixed`). */
export type DecimalLike = string | { toFixed(digits: number): string };

const DECIMAL_RATE = /^(\d{1,10})(?:\.(\d{1,8}))?$/;

/**
 * Parses a positive decimal with at most 10 integer and 8 fraction digits
 * ("83.12345678"). Exponent notation, signs and extra digits are rejected.
 */
export function fxRateFromDecimal(input: DecimalLike): FxRate {
  const text = (typeof input === "string" ? input : input.toFixed(FX_RATE_DECIMALS)).trim();
  const match = DECIMAL_RATE.exec(text);
  if (!match) throw new RangeError(`Invalid FX rate "${text}": expected up to 10 digits and 8 decimals`);
  const whole = BigInt(match[1] as string);
  const fraction = BigInt((match[2] ?? "").padEnd(FX_RATE_DECIMALS, "0"));
  const scaled = whole * FX_RATE_SCALE + fraction;
  if (scaled === 0n) throw new RangeError("FX rate must be positive");
  return Object.freeze({ scaled });
}

/** From parts per million (rate × 10^6), e.g. 11_976 ppm = 0.011976. */
export function fxRateFromPpm(ppm: number | bigint): FxRate {
  if (typeof ppm === "number" && !Number.isSafeInteger(ppm))
    throw new RangeError(`ppm must be an integer, got ${ppm}`);
  const value = BigInt(ppm);
  if (value <= 0n) throw new RangeError("FX rate must be positive");
  return Object.freeze({ scaled: value * 100n });
}

/** "83.12345678" — always 8 decimals, the `numeric(18,8)` text form. */
export function fxRateToDecimal(rate: FxRate): string {
  const whole = rate.scaled / FX_RATE_SCALE;
  const fraction = (rate.scaled % FX_RATE_SCALE).toString().padStart(FX_RATE_DECIMALS, "0");
  return `${whole}.${fraction}`;
}

/** Parts per million, rounded (default half-up). */
export function fxRateToPpm(rate: FxRate, mode: RoundingMode = "HALF_UP"): bigint {
  return divideRounded(rate.scaled, 100n, mode);
}

/** Identity rate (Order.fxRateToInr is 1 for INR orders). */
export const FX_RATE_ONE: FxRate = Object.freeze({ scaled: FX_RATE_SCALE });

/** 1 / rate, rounded to 8 decimals. Throws if the inverse rounds to zero. */
export function invertFxRate(rate: FxRate, mode: RoundingMode = "HALF_UP"): FxRate {
  const scaled = divideRounded(FX_RATE_SCALE * FX_RATE_SCALE, rate.scaled, mode);
  if (scaled <= 0n) throw new RangeError("Inverse FX rate rounds to zero at 8 decimals");
  return Object.freeze({ scaled });
}

/** `fx.roundingRule` Setting: rounding mode and increment in the target currency's minor units. */
export type FxRoundingRule = { mode: RoundingMode; incrementMinor: number };
export const DEFAULT_FX_ROUNDING_RULE: FxRoundingRule = Object.freeze({ mode: "HALF_UP", incrementMinor: 1 });

export type ConvertOptions = {
  /** FX buffer Setting in basis points, applied as × (1 + buffer). Default 0. */
  bufferBps?: number;
  /** Default: half-up to the minor unit. */
  rounding?: FxRoundingRule;
};

/**
 * Converts `value` into `to` at `rate` (target per one source unit), with an
 * optional buffer and rounding rule, in exact integer arithmetic:
 * minor_to = minor_from × 10^(exp_to − exp_from) × rate × (10000 + buffer) / 10000.
 * Same-currency conversion requires the identity rate.
 */
export function convertMoney(
  value: Money,
  to: CurrencyCode,
  rate: FxRate,
  options: ConvertOptions = {},
): Money {
  const { bufferBps = 0, rounding = DEFAULT_FX_ROUNDING_RULE } = options;
  assertBps(bufferBps, "bufferBps");
  if (!isCurrencyCode(to)) throw new RangeError(`Unsupported currency: "${String(to)}"`);
  if (value.currency === to && rate.scaled !== FX_RATE_SCALE) {
    throw new RangeError(`Converting ${to} to itself needs the identity rate`);
  }
  if (!Number.isSafeInteger(rounding.incrementMinor) || rounding.incrementMinor < 1) {
    throw new RangeError(`incrementMinor must be a positive integer, got ${rounding.incrementMinor}`);
  }
  const numerator = toBigInt(value) * rate.scaled * BigInt(BPS_DENOMINATOR + bufferBps) * minorFactor(to);
  const denominator = FX_RATE_SCALE * BigInt(BPS_DENOMINATOR) * minorFactor(value.currency);
  const increment = BigInt(rounding.incrementMinor);
  return fromBigIntMinor(divideRounded(numerator, denominator * increment, rounding.mode) * increment, to);
}

// ---------------------------------------------------------------------------
// Decimal text and display
// ---------------------------------------------------------------------------

/** "1250.00" (plain, no grouping or symbol; minor digits per currency). */
export function toMajorString(value: Money): string {
  const exponent = currencyExponent(value.currency);
  const amount = toBigInt(value);
  const magnitude = amount < 0n ? -amount : amount;
  const factor = minorFactor(value.currency);
  const whole = (magnitude / factor).toString();
  const sign = amount < 0n ? "-" : "";
  if (exponent === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${(magnitude % factor).toString().padStart(exponent, "0")}`;
}

/**
 * Parses a major-unit decimal typed by staff or sent as text ("1,25,000",
 * "1250.5", "-12.30") into Money. Grouping commas, spaces and underscores are
 * ignored; more fraction digits than the currency allows are rejected.
 */
export function parseMajor(input: string, currency: CurrencyCode): Money {
  const text = input.trim().replace(/[,\s_]/g, "");
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new RangeError(`Invalid amount "${input}"`);
  const exponent = currencyExponent(currency);
  const fraction = match[3] ?? "";
  if (fraction.length > exponent) {
    throw new RangeError(`Amount "${input}" has more than ${exponent} decimal places for ${currency}`);
  }
  const minor =
    BigInt(match[2] as string) * minorFactor(currency) + BigInt(fraction.padEnd(exponent, "0") || "0");
  return fromBigIntMinor(match[1] ? -minor : minor, currency);
}

export type FormatMoneyOptions = {
  /** "symbol" (default): ₹1,25,000; "code": INR 1,25,000. */
  display?: "symbol" | "code";
  /** "auto" (default) drops a zero minor part (₹1,25,000); "always" keeps it (₹1,25,000.00, invoices). */
  minorDigits?: "auto" | "always";
  /** Force grouping; default en-IN (indian) for INR, international otherwise. */
  grouping?: "indian" | "international";
  /** "auto" (default) signs negatives only; "always" also prefixes "+" on positives. */
  signDisplay?: "auto" | "always";
};

/**
 * Formats money for display, deterministically on server and client.
 * INR uses en-IN grouping (₹1,25,000, §5.4); others group in threes
 * ($1,250.50, AED 12,500). Negatives use U+2212 (−₹500).
 */
export function formatMoney(value: Money, options: FormatMoneyOptions = {}): string {
  const { display = "symbol", minorDigits = "auto", signDisplay = "auto" } = options;
  const grouping = options.grouping ?? (value.currency === "INR" ? "indian" : "international");
  const exponent = currencyExponent(value.currency);
  const amount = toBigInt(value);
  const magnitude = amount < 0n ? -amount : amount;
  const factor = minorFactor(value.currency);
  const minor = magnitude % factor;
  let number = groupDigits((magnitude / factor).toString(), grouping);
  if (exponent > 0 && (minorDigits === "always" || minor !== 0n)) {
    number += `.${minor.toString().padStart(exponent, "0")}`;
  }
  const symbol = display === "symbol" ? CURRENCY_SYMBOLS[value.currency] : undefined;
  const body = symbol ? `${symbol}${number}` : `${value.currency} ${number}`;
  if (amount < 0n) return `${MINUS_SIGN}${body}`;
  if (signDisplay === "always" && amount > 0n) return `+${body}`;
  return body;
}

/** The currency's display symbol, or its code when it has none. */
export function currencySymbol(currency: CurrencyCode): string {
  return CURRENCY_SYMBOLS[currency] ?? currency;
}

/** JSON shape for the API (§9.1): `{ amountMinor, currency }` as plain data. */
export function toMoneyJson(value: Money): { amountMinor: number; currency: CurrencyCode } {
  return { amountMinor: value.amountMinor, currency: value.currency };
}
