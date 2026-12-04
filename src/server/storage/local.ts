import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { contentTypeForKey } from "./content-types";
import { assertValidStorageKey } from "./keys";
import { LocalUrlSigner } from "./local-signing";
import { clampSignedUrlSeconds, type ObjectHead, type PutOptions, type SignedUrlOptions, type StorageAdapter, type StorageBucket, type StoredObject } from "./types";

/** Route that serves signed PRIVATE files for the local driver (src/app/api/v1/media/private/[...key]). */
export const LOCAL_PRIVATE_ROUTE = "/api/v1/media/private";

/**
 * Local disk adapter: `<root>/public/<key>` and `<root>/private/<key>` (root defaults to
 * ./.storage). Public files are served by src/app/media/[...key]/route.ts; private files only
 * through HMAC-signed, expiring URLs. Content types come from the key's extension, which the
 * server chose from the sniffed format.
 */
export class LocalDiskStorage implements StorageAdapter {
  readonly driver = "local" as const;
  readonly root: string;
  readonly #publicBaseUrl: string;
  readonly #signer: LocalUrlSigner;

  constructor(options: { root: string; publicBaseUrl: string; sessionSecret?: string | undefined }) {
    this.root = path.resolve(options.root);
    this.#publicBaseUrl = options.publicBaseUrl.replace(/\/+$/, "");
    this.#signer = new LocalUrlSigner({ root: this.root, sessionSecret: options.sessionSecret });
  }

  filePath(bucket: StorageBucket, key: string): string {
    assertValidStorageKey(key);
    const base = path.join(this.root, bucket === "PUBLIC" ? "public" : "private");
    const resolved = path.resolve(base, key);
    // Defence in depth: the key grammar already excludes traversal.
    if (!resolved.startsWith(base + path.sep)) throw new Error("Invalid storage key");
    return resolved;
  }

  async put(bucket: StorageBucket, key: string, body: Uint8Array, _options: PutOptions): Promise<void> {
    const file = this.filePath(bucket, key);
    await mkdir(path.dirname(file), { recursive: true });
    // Write to a temporary name, then rename, so a reader never sees a partial file.
    const temp = `${file}.${randomBytes(6).toString("hex")}.tmp`;
    await writeFile(temp, body, { mode: 0o640 });
    await rename(temp, file);
  }

  async get(bucket: StorageBucket, key: string): Promise<StoredObject | null> {
    const file = this.filePath(bucket, key);
    try {
      const body = new Uint8Array(await readFile(file));
      return { body, size: body.byteLength, contentType: contentTypeForKey(key) ?? "application/octet-stream" };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async head(bucket: StorageBucket, key: string): Promise<ObjectHead | null> {
    const file = this.filePath(bucket, key);
    try {
      const info = await stat(file);
      if (!info.isFile()) return null;
      return { size: info.size, contentType: contentTypeForKey(key) ?? "application/octet-stream" };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async delete(bucket: StorageBucket, key: string): Promise<void> {
    await rm(this.filePath(bucket, key), { force: true });
  }

  publicUrl(key: string): string {
    assertValidStorageKey(key);
    return `${this.#publicBaseUrl}/${key}`;
  }

  async signedUrl(key: string, options: SignedUrlOptions = {}): Promise<string> {
    assertValidStorageKey(key);
    const expiresAt = Math.floor(Date.now() / 1000) + clampSignedUrlSeconds(options.expiresInSeconds);
    const downloadName = options.downloadName ?? null;
    const params = new URLSearchParams({ exp: String(expiresAt), sig: this.#signer.sign(key, expiresAt, downloadName) });
    if (downloadName !== null) params.set("dl", downloadName);
    return `${LOCAL_PRIVATE_ROUTE}/${key}?${params.toString()}`;
  }

  /** Checks a signed URL's parameters (used by the local private route). */
  verifySignedUrl(key: string, params: { exp: string | null; sig: string | null; dl: string | null }): boolean {
    if (!params.exp || !params.sig || !/^\d{1,12}$/.test(params.exp)) return false;
    return this.#signer.verify(key, Number(params.exp), params.dl, params.sig);
  }
}

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}
