import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function sha256Hex(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex");
}

export function hmacSha256Hex(secret: string | Uint8Array, input: string | Uint8Array): string {
  return createHmac("sha256", secret).update(input).digest("hex");
}

/** Constant-time string comparison (secrets, signatures, §9.13). Lengths leak; contents do not. */
export function safeEqual(a: string, b: string): boolean {
  // Compare fixed-length digests so unequal lengths still take constant time.
  const da = createHash("sha256").update(a).digest();
  const db = createHash("sha256").update(b).digest();
  return timingSafeEqual(da, db) && a.length === b.length;
}

/** The token from `Authorization: Bearer <token>`, or null. */
export function bearerToken(headers: Headers): string | null {
  const value = headers.get("authorization");
  if (!value) return null;
  const match = /^Bearer\s+(.+)$/i.exec(value.trim());
  return match?.[1]?.trim() || null;
}
