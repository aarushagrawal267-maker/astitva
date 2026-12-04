/**
 * Shared Zod 4 schemas and helpers for every boundary (spec §9.1 validation
 * limits, §8.1 money, §14.2 identifiers, §11.1 address fields). Pure and
 * isomorphic, so the same schema validates a form in the browser, a Server
 * Action and a route handler.
 */
import { z } from "zod";
import {
  type CurrencyCode,
  type FxRate,
  type LaunchCurrency,
  type Money,
  LAUNCH_CURRENCIES,
  ROUNDING_MODES,
  SUPPORTED_CURRENCIES,
  fxRateFromDecimal,
  money,
} from "./money";
import { CRAFT_CODE_PATTERN, normalizeOrderNumber, parseCreationSerial, parsePublicCode } from "./ids";
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "./slug";

// ---------------------------------------------------------------------------
// Limits (§9.1)
// ---------------------------------------------------------------------------

export const LIMITS = {
  name: 120,
  message: 5000,
  arrayItems: 100,
  email: 254,
  pageDefault: 20,
  pageMax: 100,
  cursor: 512,
} as const;

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

export const currencyCodeSchema = z.enum(SUPPORTED_CURRENCIES as [CurrencyCode, ...CurrencyCode[]]);
export const launchCurrencySchema = z.enum(
  LAUNCH_CURRENCIES as unknown as [LaunchCurrency, ...LaunchCurrency[]],
);

/** Integer minor units: a safe integer, a bigint or an integer string → number. */
export const minorAmountSchema = z
  .union([
    z.int(),
    z.bigint(),
    z
      .string()
      .trim()
      .regex(/^-?\d+$/, "Must be a whole number of minor units"),
  ])
  .transform((value, ctx) => {
    const big = BigInt(value);
    if (big > BigInt(Number.MAX_SAFE_INTEGER) || big < BigInt(Number.MIN_SAFE_INTEGER)) {
      ctx.addIssue({ code: "custom", message: "Amount is too large" });
      return z.NEVER;
    }
    return Number(big);
  });

/** `{ amountMinor, currency }` (§9.1), strict, → frozen Money. */
export const moneySchema = z
  .strictObject({ amountMinor: z.int(), currency: currencyCodeSchema })
  .transform((value): Money => money(value.amountMinor, value.currency));

/** Money that must be zero or more (prices, payments). */
export const nonNegativeMoneySchema = z
  .strictObject({ amountMinor: z.int().nonnegative(), currency: currencyCodeSchema })
  .transform((value): Money => money(value.amountMinor, value.currency));

/** Basis points 0–10000 (rates, discounts, deposit shares). */
export const bpsSchema = z.int().min(0).max(10_000);

/** `numeric(18,8)` decimal string → exact FxRate. */
export const fxRateSchema = z
  .string()
  .trim()
  .regex(/^\d{1,10}(?:\.\d{1,8})?$/, "Use a decimal with at most 8 places")
  .refine((value) => /[1-9]/.test(value), "Rate must be positive")
  .transform((value): FxRate => fxRateFromDecimal(value));

/** `fx.roundingRule` Setting value. */
export const fxRoundingRuleSchema = z.strictObject({
  mode: z.enum(ROUNDING_MODES),
  incrementMinor: z.int().min(1).max(1_000_000),
});

// ---------------------------------------------------------------------------
// Identifiers
// ---------------------------------------------------------------------------

export const uuidSchema = z.uuid();

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(SLUG_MAX_LENGTH)
  .regex(SLUG_PATTERN, "Use lowercase letters, digits and single hyphens");

export const craftCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(CRAFT_CODE_PATTERN, "Craft code is 3–4 letters");

/** Order number in any typed form → "AST-XXXXXXXX". */
export const orderNumberSchema = z
  .string()
  .max(40)
  .transform((value, ctx) => {
    const normalized = normalizeOrderNumber(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "That is not an order number" });
      return z.NEVER;
    }
    return normalized;
  });

const PUBLIC_CODE_MESSAGES = {
  EMPTY: "Enter the code on the certificate card",
  LENGTH: "The code has 13 characters",
  CHARACTERS: "The code uses letters and digits only",
  CHECK_CHARACTER: "This code looks mistyped. Check the last character.",
} as const;

/** Certificate publicCode in any typed form → stored 13-character form. */
export const publicCodeSchema = z
  .string()
  .max(200)
  .transform((value, ctx) => {
    const parsed = parsePublicCode(value);
    if (!parsed.ok) {
      ctx.addIssue({
        code: "custom",
        message: PUBLIC_CODE_MESSAGES[parsed.reason],
        params: { reason: parsed.reason },
      });
      return z.NEVER;
    }
    return parsed.code;
  });

/** Creation serial → canonical "AST-{CRAFT}-{YYYY}-{NNNNN}". */
export const creationSerialSchema = z
  .string()
  .max(40)
  .transform((value, ctx) => {
    const parsed = parseCreationSerial(value);
    if (!parsed) {
      ctx.addIssue({ code: "custom", message: "That is not a serial (AST-CRAFT-YYYY-NNNNN)" });
      return z.NEVER;
    }
    return parsed.serial;
  });

// ---------------------------------------------------------------------------
// People, addresses, tax ids
// ---------------------------------------------------------------------------

/** Trimmed text with a length range; empty after trimming fails when min ≥ 1. */
export function textSchema(max: number, min = 1) {
  return z.string().trim().min(min).max(max);
}

export const nameSchema = textSchema(LIMITS.name);
export const messageSchema = textSchema(LIMITS.message);

/** Trimmed, lower-cased email (§9.1). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(LIMITS.email)
  .pipe(z.email("Enter a valid email address"));

/** E.164 phone: spaces, hyphens, dots and parentheses are removed first ("+91 98765 43210" → "+919876543210"). */
export const e164PhoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s\-.()]/g, ""))
  .pipe(
    z.string().regex(/^\+[1-9]\d{6,14}$/, "Enter the number with its country code, e.g. +91 98765 43210"),
  );

/** Indian PIN code: six digits, first not zero. */
export const indianPinCodeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(z.string().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code"));

/** HSN / ITC-HS code: 4, 6 or 8 digits (§11.12). */
export const hsnCodeSchema = z
  .string()
  .trim()
  .regex(/^(?:\d{4}|\d{6}|\d{8})$/, "HSN code is 4, 6 or 8 digits");

const BASE36 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** GSTIN check character (Luhn mod 36 over the first 14 characters). */
export function gstinCheckCharacter(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const product = BASE36.indexOf(first14[i] as string) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return BASE36[(36 - (sum % 36)) % 36] as string;
}

/** Format + checksum validation of a regular GSTIN; it does not prove registration. */
export function isValidGstin(value: string): boolean {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value)) return false;
  return gstinCheckCharacter(value) === value[14];
}

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(isValidGstin, "Enter a valid 15-character GSTIN");

// ---------------------------------------------------------------------------
// Lists, pagination, dates
// ---------------------------------------------------------------------------

/** An array capped at 100 items by default (§9.1). */
export function boundedArray<T extends z.ZodType>(item: T, max: number = LIMITS.arrayItems) {
  return z.array(item).max(max);
}

/** `?limit=&cursor=` (§9.1): limit defaults to 20 and is capped at 100. */
export const paginationSchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(LIMITS.pageMax).default(LIMITS.pageDefault),
  cursor: z.string().min(1).max(LIMITS.cursor).optional(),
});

/** ISO 8601 timestamp with an offset or Z (§9.1). */
export const isoDateTimeSchema = z.iso.datetime({ offset: true });

/** HTML checkbox: "on" / "true" / "1" / true → true; absent or anything else → false. */
export const checkboxSchema = z
  .union([z.boolean(), z.string(), z.undefined(), z.null()])
  .transform((value) => value === true || value === "on" || value === "true" || value === "1");

// ---------------------------------------------------------------------------
// FormData and error shaping
// ---------------------------------------------------------------------------

export type FormValue = string | File;
export type FormObject = Record<string, FormValue | FormValue[]>;

/**
 * FormData → plain object. Repeated keys and keys ending in "[]" become arrays
 * (the "[]" is dropped). Next's internal "$ACTION_…" fields are skipped.
 */
export function formDataToObject(formData: FormData): FormObject {
  const result: FormObject = {};
  for (const [rawKey, value] of formData.entries()) {
    if (rawKey.startsWith("$ACTION")) continue;
    const isList = rawKey.endsWith("[]");
    const key = isList ? rawKey.slice(0, -2) : rawKey;
    const existing = result[key];
    if (existing === undefined) result[key] = isList ? [value] : value;
    else if (Array.isArray(existing)) existing.push(value);
    else result[key] = [existing, value];
  }
  return result;
}

/** Field path → messages; issues without a path go under "_form". */
export function fieldErrorsFromZod(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "_form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}

export type ProblemFieldError = { field: string; code: string; message: string };

/** §9.1 problem `errors[]`: `{ field, code, message }` per issue. */
export function problemErrorsFromZod(error: z.ZodError): ProblemFieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.map(String).join("."),
    code: issue.code.toUpperCase(),
    message: issue.message,
  }));
}

export type FormParseResult<T> =
  { success: true; data: T } | { success: false; fieldErrors: Record<string, string[]>; error: z.ZodError };

/** Validates FormData with a schema; failure carries `fieldErrors` ready for FormState. */
export function parseFormData<T extends z.ZodType>(
  schema: T,
  formData: FormData,
): FormParseResult<z.output<T>> {
  const result = schema.safeParse(formDataToObject(formData));
  if (result.success) return { success: true, data: result.data };
  return { success: false, fieldErrors: fieldErrorsFromZod(result.error), error: result.error };
}
