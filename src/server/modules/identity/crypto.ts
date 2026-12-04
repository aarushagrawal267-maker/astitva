import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { sessionSecret, totpEncryptionKey } from "./config";

/** 256-bit random token, base64url (43 chars). Used for session cookies and AuthTokens (§10.2). */
export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 hex digest. Tokens are stored only as this hash (§8.3). */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Keyed hash of an IP address (§17: hashed IPs only). Null when unknown. */
export function hashIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  return createHmac("sha256", sessionSecret()).update(`ip:${ip.trim().toLowerCase()}`).digest("base64url").slice(0, 32);
}

/** Keyed digest used for rate-limit keys that would otherwise carry an email address. */
export function keyedDigest(label: string, value: string): string {
  return createHmac("sha256", sessionSecret()).update(`${label}:${value}`).digest("base64url").slice(0, 32);
}

export function constantTimeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Uniform 6-digit numeric code (CHECKOUT_CODE). */
export function randomDigits(length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) out += String(randomInt(0, 10));
  return out;
}

// AES-256-GCM envelope for TOTP secrets: "v1.<iv>.<tag>.<ciphertext>" (base64url parts).
// The version prefix allows a later move to KMS envelope encryption (§17) without ambiguity.
const PREFIX = "v1";

export function encryptSecret(plaintext: string, aad: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", totpEncryptionKey(), iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptSecret(envelope: string, aad: string): string {
  const parts = envelope.split(".");
  if (parts.length !== 4 || parts[0] !== PREFIX) throw new Error("Unsupported secret envelope");
  const [, ivB64, tagB64, ctB64] = parts as [string, string, string, string];
  const decipher = createDecipheriv("aes-256-gcm", totpEncryptionKey(), Buffer.from(ivB64, "base64url"));
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64url")), decipher.final()]).toString("utf8");
}
