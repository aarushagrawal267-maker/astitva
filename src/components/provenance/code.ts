/**
 * Certificate publicCode helpers for the verify UI (§14.2, §5B.12). Thin wrappers over src/lib/ids,
 * the single implementation of the code format (12 Crockford base32 characters + 1 Luhn mod 32
 * check character). Pure; safe on server and client.
 */
import {
  crockfordCheckCharacter, isCrockford, normalizeCrockford, normalizeOrderNumber, parseCreationSerial, parsePublicCode,
  PUBLIC_CODE_LENGTH, PUBLIC_CODE_RANDOM_LENGTH,
} from "@/lib/ids";

export type CodeShape = "empty" | "partial" | "valid" | "mistyped" | "serial" | "order";

/** Uppercase, drop separators, read I/L as 1 and O as 0 (§5B.12). */
export function normaliseCode(input: string): string {
  return normalizeCrockford(input);
}

/** Check character for a 12-character body, or null if the body is not Crockford base32. */
export function checkCharFor(body: string): string | null {
  return body.length > 0 && isCrockford(body) ? crockfordCheckCharacter(body) : null;
}

/**
 * True for input that starts like a piece serial or an order number ("AST-BLP-2027-00042", "AST-7K2M9QXD"): "AST"
 * then a separator, which a certificate code (grouped in fours) never has. The field leaves such input as typed, so
 * classifyCode can say what it is instead of the mask turning it into a mistyped code.
 */
export function isSerialOrOrderInput(raw: string): boolean {
  return /^\s*AST\s*[-‐-―−._\s]/i.test(raw);
}

/** Display grouping XXXX-XXXX-XXXX-X for a normalised (possibly partial) code. */
export function formatCode(norm: string): string {
  return [norm.slice(0, 4), norm.slice(4, 8), norm.slice(8, 12), norm.slice(12, PUBLIC_CODE_LENGTH)].filter(Boolean).join("-");
}

export function classifyCode(raw: string): CodeShape {
  const t = raw.trim();
  if (!t) return "empty";
  if (parseCreationSerial(t)) return "serial";
  if (normalizeOrderNumber(t)) return "order";
  const parsed = parsePublicCode(t);
  if (parsed.ok) return "valid";
  const n = normaliseCode(t);
  if (parsed.reason === "LENGTH" && n.length <= PUBLIC_CODE_RANDOM_LENGTH) return "partial";
  return "mistyped";
}

export const HELP: Record<"mistyped" | "serial" | "order", string> = {
  mistyped: "This code looks mistyped. Check the last character.",
  serial: "That is the piece's serial. Use the 13-character code on the certificate card.",
  order: "That is an order number. Use the 13-character code on the certificate card.",
};
