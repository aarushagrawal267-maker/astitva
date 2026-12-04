/**
 * Identifiers (spec §8.1, §8.7, §8.9, §10.11, §14.2). Pure and isomorphic;
 * randomness comes from Web Crypto (`globalThis.crypto`, available in Node 22
 * and every supported browser), never `Math.random`.
 *
 * - Internal primary keys: UUIDv7 (`uuidv7()`), never shown in customer URLs.
 * - Order number: "AST-" + 8 random Crockford base32 characters ("AST-7K2M9QXD").
 * - Creation serial: "AST-{CRAFTCODE}-{YYYY}-{NNNNN}" ("AST-BLP-2027-00042"),
 *   sequential per craft and year; the sequence itself is allocated by the
 *   production module inside its transaction.
 * - Certificate publicCode: 12 random Crockford base32 characters + 1 Luhn
 *   mod 32 check character, stored as 13 characters (char(13)) and displayed
 *   "XXXX-XXXX-XXXX-X". A failed check character is detected without a
 *   database query ("this code looks mistyped").
 */

export const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CROCKFORD_BASE = CROCKFORD_ALPHABET.length; // 32

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

/** `length` uniformly random Crockford base32 characters (32 divides 256: no modulo bias). */
export function randomCrockford(length: number): string {
  if (!Number.isSafeInteger(length) || length < 1)
    throw new RangeError(`length must be a positive integer, got ${length}`);
  let out = "";
  for (const byte of randomBytes(length)) out += CROCKFORD_ALPHABET[byte & 31];
  return out;
}

/**
 * Normalises human input to Crockford form: uppercase, separators (spaces,
 * hyphens, dashes, dots, underscores) removed, I and L read as 1, O as 0.
 * Other characters are kept so validation can reject them.
 */
export function normalizeCrockford(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s\-‐-―−._]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0");
}

export function isCrockford(value: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]+$/.test(value);
}

function codePoint(char: string): number {
  const index = CROCKFORD_ALPHABET.indexOf(char);
  if (index < 0) throw new RangeError(`"${char}" is not a Crockford base32 character`);
  return index;
}

function luhnSum(input: string, startFactor: 1 | 2): number {
  let factor = startFactor;
  let sum = 0;
  for (let i = input.length - 1; i >= 0; i -= 1) {
    let addend = factor * codePoint(input[i] as string);
    factor = factor === 2 ? 1 : 2;
    addend = Math.floor(addend / CROCKFORD_BASE) + (addend % CROCKFORD_BASE);
    sum += addend;
  }
  return sum;
}

/** Luhn mod 32 check character over the Crockford alphabet (§14.2). */
export function crockfordCheckCharacter(body: string): string {
  const remainder = luhnSum(body, 2) % CROCKFORD_BASE;
  return CROCKFORD_ALPHABET[(CROCKFORD_BASE - remainder) % CROCKFORD_BASE] as string;
}

/** True when the last character is the correct Luhn mod 32 check for the rest. */
export function hasValidCheckCharacter(codeWithCheck: string): boolean {
  if (codeWithCheck.length < 2 || !isCrockford(codeWithCheck)) return false;
  return luhnSum(codeWithCheck, 1) % CROCKFORD_BASE === 0;
}

// ---------------------------------------------------------------------------
// Certificate publicCode
// ---------------------------------------------------------------------------

export const PUBLIC_CODE_RANDOM_LENGTH = 12;
export const PUBLIC_CODE_LENGTH = PUBLIC_CODE_RANDOM_LENGTH + 1;

/** A new publicCode in stored form (13 characters, no separators). Retry on a unique-constraint collision. */
export function generatePublicCode(): string {
  const body = randomCrockford(PUBLIC_CODE_RANDOM_LENGTH);
  return body + crockfordCheckCharacter(body);
}

/** Display form "XXXX-XXXX-XXXX-X". Accepts any input that parses as a valid code. */
export function formatPublicCode(code: string): string {
  const parsed = parsePublicCode(code);
  if (!parsed.ok) throw new RangeError(`Not a valid publicCode: "${code}"`);
  const c = parsed.code;
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}-${c.slice(12)}`;
}

export type PublicCodeParseResult =
  { ok: true; code: string } | { ok: false; reason: "EMPTY" | "LENGTH" | "CHARACTERS" | "CHECK_CHARACTER" };

/**
 * Normalises and validates user input (typed, scanned or a pasted
 * `/verify/<code>` URL). `CHECK_CHARACTER` means "this code looks mistyped":
 * answer it without a database lookup.
 */
export function parsePublicCode(input: string): PublicCodeParseResult {
  let text = input.trim();
  if (text.includes("/")) {
    const segments = text.split(/[/?#]/).filter((segment) => segment.length > 0);
    const verifyIndex = segments.findIndex((segment) => segment.toLowerCase() === "verify");
    text = (verifyIndex >= 0 ? segments[verifyIndex + 1] : segments[segments.length - 1]) ?? "";
  }
  const code = normalizeCrockford(text);
  if (code.length === 0) return { ok: false, reason: "EMPTY" };
  if (!isCrockford(code)) return { ok: false, reason: "CHARACTERS" };
  if (code.length !== PUBLIC_CODE_LENGTH) return { ok: false, reason: "LENGTH" };
  if (!hasValidCheckCharacter(code)) return { ok: false, reason: "CHECK_CHARACTER" };
  return { ok: true, code };
}

export function isValidPublicCode(input: string): boolean {
  return parsePublicCode(input).ok;
}

// ---------------------------------------------------------------------------
// Order number
// ---------------------------------------------------------------------------

export const ORDER_NUMBER_PREFIX = "AST-";
export const ORDER_NUMBER_RANDOM_LENGTH = 8;
const ORDER_NUMBER_PATTERN = /^AST-[0-9A-HJKMNP-TV-Z]{8}$/;

/** A new random order number, "AST-" + 8 Crockford characters. Retry on a unique-constraint collision. */
export function orderNumber(): string {
  return ORDER_NUMBER_PREFIX + randomCrockford(ORDER_NUMBER_RANDOM_LENGTH);
}

/** Strict check of the canonical form. */
export function isOrderNumber(value: string): boolean {
  return ORDER_NUMBER_PATTERN.test(value);
}

/**
 * Canonicalises typed input ("ast 7k2m-9qxd", "AST7K2M9QXD") to "AST-7K2M9QXD",
 * or returns null if it cannot be an order number.
 */
export function normalizeOrderNumber(input: string): string | null {
  const compact = input
    .trim()
    .toUpperCase()
    .replace(/[\s\-‐-―−._]/g, "");
  if (!compact.startsWith("AST")) return null;
  const candidate = ORDER_NUMBER_PREFIX + normalizeCrockford(compact.slice(3));
  return isOrderNumber(candidate) ? candidate : null;
}

// ---------------------------------------------------------------------------
// Creation serial
// ---------------------------------------------------------------------------

export const CRAFT_CODE_PATTERN = /^[A-Z]{3,4}$/;
export const SERIAL_MAX_SEQUENCE = 99_999;
const SERIAL_PATTERN = /^AST-([A-Z]{3,4})-(\d{4})-(\d{5})$/;

export function isCraftCode(value: string): boolean {
  return CRAFT_CODE_PATTERN.test(value);
}

/**
 * "AST-{CRAFT}-{YYYY}-{NNNNN}". `craftCode` is 3–4 letters (uppercased here),
 * `year` 2000–9999, `n` 1–99999. Throws RangeError otherwise.
 */
export function creationSerial(craftCode: string, year: number, n: number): string {
  const code = craftCode.trim().toUpperCase();
  if (!isCraftCode(code)) throw new RangeError(`Craft code must be 3–4 letters, got "${craftCode}"`);
  if (!Number.isSafeInteger(year) || year < 2000 || year > 9999)
    throw new RangeError(`Invalid serial year ${year}`);
  if (!Number.isSafeInteger(n) || n < 1 || n > SERIAL_MAX_SEQUENCE) {
    throw new RangeError(`Serial sequence must be between 1 and ${SERIAL_MAX_SEQUENCE}, got ${n}`);
  }
  return `AST-${code}-${year}-${String(n).padStart(5, "0")}`;
}

export type ParsedSerial = { serial: string; craftCode: string; year: number; sequence: number };

/** Parses a serial (case-insensitive, trimmed, spaces around hyphens tolerated) or returns null. */
export function parseCreationSerial(input: string): ParsedSerial | null {
  const text = input
    .trim()
    .toUpperCase()
    .replace(/\s*[-‐-―−]\s*/g, "-");
  const match = SERIAL_PATTERN.exec(text);
  if (!match) return null;
  const year = Number(match[2]);
  const sequence = Number(match[3]);
  if (year < 2000 || sequence < 1) return null;
  return { serial: text, craftCode: match[1] as string, year, sequence };
}

export function isCreationSerial(input: string): boolean {
  return parseCreationSerial(input) !== null;
}

// ---------------------------------------------------------------------------
// /verify input classification (§5B inline help)
// ---------------------------------------------------------------------------

export type IdentifierKind = "PUBLIC_CODE" | "PUBLIC_CODE_MISTYPED" | "SERIAL" | "ORDER_NUMBER" | "UNKNOWN";

/**
 * Tells the /verify form what a visitor typed, so it can answer "That is the
 * piece's serial…", "That is an order number…" or "This code looks mistyped…".
 */
export function classifyIdentifier(input: string): IdentifierKind {
  if (parseCreationSerial(input)) return "SERIAL";
  if (normalizeOrderNumber(input)) return "ORDER_NUMBER";
  const parsed = parsePublicCode(input);
  if (parsed.ok) return "PUBLIC_CODE";
  return parsed.reason === "CHECK_CHARACTER" ? "PUBLIC_CODE_MISTYPED" : "UNKNOWN";
}

// ---------------------------------------------------------------------------
// UUIDv7 and opaque tokens
// ---------------------------------------------------------------------------

let lastTimestamp = -1;
let lastSequence = 0;

/**
 * RFC 9562 UUIDv7: 48-bit Unix milliseconds, then a 12-bit counter (random
 * start each millisecond, incremented within it, so ids generated in one
 * process sort in creation order), then 62 random bits.
 */
export function uuidv7(now: number = Date.now()): string {
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError(`Invalid timestamp ${now}`);
  const bytes = randomBytes(16);
  let timestamp = now;
  let sequence: number;
  if (timestamp > lastTimestamp) {
    sequence = (((bytes[6] as number) << 8) | (bytes[7] as number)) & 0x7ff; // leave headroom for increments
  } else {
    timestamp = lastTimestamp;
    sequence = lastSequence + 1;
    if (sequence > 0xfff) {
      timestamp += 1;
      sequence = 0;
    }
  }
  lastTimestamp = timestamp;
  lastSequence = sequence;

  let t = timestamp;
  for (let i = 5; i >= 0; i -= 1) {
    bytes[i] = t % 256;
    t = Math.floor(t / 256);
  }
  bytes[6] = 0x70 | (sequence >> 8);
  bytes[7] = sequence & 0xff;
  bytes[8] = 0x80 | ((bytes[8] as number) & 0x3f);
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Milliseconds since the epoch encoded in a UUIDv7, or null for other versions. */
export function uuidv7Timestamp(value: string): number | null {
  if (!isUuid(value) || value[14] !== "7") return null;
  return Number.parseInt(value.slice(0, 8) + value.slice(9, 13), 16);
}

/**
 * An opaque URL-safe token (base64url, no padding) with `bytes` of entropy;
 * default 32 bytes = 256 bits (quote tokens, ORDER_ACCESS links, §10.11).
 * Store only a hash of it.
 */
export function randomToken(bytes = 32): string {
  if (!Number.isSafeInteger(bytes) || bytes < 16)
    throw new RangeError(`A token needs at least 16 bytes, got ${bytes}`);
  let binary = "";
  for (const byte of randomBytes(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
