import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// Signed URLs for PRIVATE files under the local disk driver. The R2 driver uses S3 SigV4
// presigned URLs instead (r2-presign.ts). A signature covers the key, the expiry and the
// download name, so none of them can be altered; URLs live 5 minutes at most (§7.7).
//
// Key: derived from SESSION_SECRET when set; otherwise a random key generated once into
// <storage root>/keys/media-url.key (never committed; .storage is gitignored).

const LABEL = "astitva:media-signed-url:v1";

export class LocalUrlSigner {
  readonly #key: Buffer;

  constructor(options: { root: string; sessionSecret: string | undefined }) {
    this.#key = options.sessionSecret
      ? createHmac("sha256", options.sessionSecret).update(LABEL).digest()
      : loadOrCreateKeyFile(path.join(options.root, "keys", "media-url.key"));
  }

  sign(key: string, expiresAtUnix: number, downloadName: string | null): string {
    return createHmac("sha256", this.#key).update(payload(key, expiresAtUnix, downloadName)).digest("base64url");
  }

  verify(key: string, expiresAtUnix: number, downloadName: string | null, signature: string, nowUnix = Math.floor(Date.now() / 1000)): boolean {
    if (!Number.isSafeInteger(expiresAtUnix) || expiresAtUnix < nowUnix) return false;
    const expected = Buffer.from(this.sign(key, expiresAtUnix, downloadName), "base64url");
    const given = Buffer.from(signature, "base64url");
    return given.length === expected.length && timingSafeEqual(given, expected);
  }
}

function payload(key: string, expiresAtUnix: number, downloadName: string | null): string {
  return `${key}\n${expiresAtUnix}\n${downloadName ?? ""}`;
}

function loadOrCreateKeyFile(file: string): Buffer {
  try {
    const existing = Buffer.from(readFileSync(file, "utf8").trim(), "base64");
    if (existing.length >= 32) return existing;
  } catch {
    // Not created yet.
  }
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const key = randomBytes(32);
  try {
    // "wx" fails if another process created the file first; then read theirs.
    writeFileSync(file, key.toString("base64"), { flag: "wx", mode: 0o600 });
    return key;
  } catch {
    return Buffer.from(readFileSync(file, "utf8").trim(), "base64");
  }
}
