import "server-only";

/**
 * Redaction of P2/P3 fields (§8.1 PII classes, §7.15): passwords, tokens, secrets, TOTP, bank
 * details, KYC references, tax IDs, full addresses and phone numbers. Used by the logger and by
 * audit before/after snapshots, so a secret never reaches logs or the audit trail.
 */

export const REDACTED = "[REDACTED]";

// Matched against the lower-cased key with separators removed ("password_hash" -> "passwordhash").
// P2 (sensitive) and P3 (secrets): redacted everywhere, including the audit trail.
const SECRET_KEY_PATTERNS: readonly RegExp[] = [
  /password/,
  /passcode/,
  /secret/,
  /token/,
  /^otp/,
  /totp/,
  /recoverycode/,
  /apikey/,
  /authorization/,
  /cookie/,
  /signature/,
  /privatekey/,
  /sessionid$/,
  /bank/,
  /accountnumber/,
  /ifsc/,
  /iban/,
  /swift/,
  /upi(id|vpa)/,
  /kyc/,
  /aadhaar/,
  /^pan(number)?$/,
  /gstin/,
  /taxid/,
  /passport/,
  /cardnumber$/,
  /cvv|cvc/,
];

// P1 contact data that §7.15 also keeps out of logs (phone numbers, full addresses). The audit
// trail may hold P1 (staff need to see what changed); logs may not.
const CONTACT_KEY_PATTERNS: readonly RegExp[] = [
  /phone/,
  /mobile/,
  /address/,
  /^line[12]$/,
  /^street/,
  /postalcode/,
  /pincode/,
  /^zip/,
];

function normalise(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export type RedactionLevel = "audit" | "log";

export function isSensitiveKey(key: string, level: RedactionLevel = "audit"): boolean {
  const k = normalise(key);
  if (SECRET_KEY_PATTERNS.some((re) => re.test(k))) return true;
  return level === "log" && CONTACT_KEY_PATTERNS.some((re) => re.test(k));
}

/**
 * Deep copy of `value` as JSON-safe data with sensitive keys replaced by "[REDACTED]"
 * (level "audit": P2/P3; level "log": also P1 phone numbers and addresses; level "none" only
 * converts to JSON-safe data).
 * Dates become ISO strings, bigints and Decimals become strings, functions and symbols are
 * dropped, cycles become "[Circular]". Depth is capped to keep audit rows small.
 */
export function redact(value: unknown, options: { level?: RedactionLevel | "none"; maxDepth?: number } = {}): unknown {
  const level = options.level ?? "audit";
  const maxDepth = options.maxDepth ?? 8;
  const seen = new WeakSet<object>();
  const walk = (v: unknown, depth: number): unknown => {
    if (v === null || v === undefined) return v ?? null;
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      return typeof v === "number" && !Number.isFinite(v) ? String(v) : v;
    }
    if (typeof v === "bigint") return v.toString();
    if (typeof v === "function" || typeof v === "symbol") return undefined;
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString();
    if (typeof v !== "object") return String(v);
    if (seen.has(v)) return "[Circular]";
    if (depth >= maxDepth) return "[Truncated]";
    seen.add(v);
    if (Buffer.isBuffer(v) || v instanceof Uint8Array) return `[${v.byteLength} bytes]`;
    if (Array.isArray(v)) return v.map((item) => walk(item, depth + 1) ?? null);
    if (v instanceof Map) return walk(Object.fromEntries(v), depth);
    if (v instanceof Set) return walk([...v], depth);
    // Prisma Decimal and similar value objects
    const ctor = (v as { constructor?: { name?: string } }).constructor?.name;
    if (ctor === "Decimal" && typeof (v as { toFixed?: unknown }).toFixed === "function") return String(v);
    if (v instanceof Error) return { name: v.name, message: v.message };
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(v)) {
      if (level !== "none" && isSensitiveKey(key, level)) {
        out[key] = item === null || item === undefined ? item ?? null : REDACTED;
        continue;
      }
      const w = walk(item, depth + 1);
      if (w !== undefined) out[key] = w;
    }
    return out;
  };
  return walk(value, 0);
}

/** Paths for pino's built-in redaction (fast path for well-known log fields). */
export const LOG_REDACT_PATHS: readonly string[] = [
  "password",
  "passwordHash",
  "token",
  "tokenHash",
  "secret",
  "authorization",
  "cookie",
  "headers.authorization",
  "headers.cookie",
  'headers["set-cookie"]',
  "req.headers.authorization",
  "req.headers.cookie",
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.tokenHash",
  "*.secret",
  "*.secretEncrypted",
  "*.totp",
  "*.phone",
  "*.bankAccountNumber",
  "*.ifsc",
  "*.address",
  "*.authorization",
  "*.cookie",
];
