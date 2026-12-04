// Storage adapter contract (§7.7, brief rule 7). Two buckets, fixed by purpose:
// PUBLIC (catalogue, editorial and public 3D files; CDN, immutable) and PRIVATE (KYC,
// agreements, QC photos, invoices, certificate PDFs, original GLBs, capture archives; served
// only through short-lived signed URLs). Values match the Prisma `MediaBucket` enum.

export type StorageBucket = "PUBLIC" | "PRIVATE";

export type PutOptions = {
  contentType: string;
  cacheControl: string;
};

export type StoredObject = {
  body: Uint8Array;
  contentType: string;
  size: number;
};

export type ObjectHead = {
  contentType: string;
  size: number;
};

export type SignedUrlOptions = {
  /** At most 300 seconds (§7.7: private files are served by signed URLs of 5 minutes or less). */
  expiresInSeconds?: number;
  /** When set, the response asks the browser to download under this name. */
  downloadName?: string;
};

export interface StorageAdapter {
  readonly driver: "local" | "r2";
  /** Writes an object. Keys are content-addressed, so re-writing the same key is idempotent. */
  put(bucket: StorageBucket, key: string, body: Uint8Array, options: PutOptions): Promise<void>;
  get(bucket: StorageBucket, key: string): Promise<StoredObject | null>;
  head(bucket: StorageBucket, key: string): Promise<ObjectHead | null>;
  delete(bucket: StorageBucket, key: string): Promise<void>;
  /** Absolute or root-relative URL of a PUBLIC object (no signature; immutable cache). */
  publicUrl(key: string): string;
  /** Short-lived signed GET URL for a PRIVATE object. Callers must authorize first. */
  signedUrl(key: string, options?: SignedUrlOptions): Promise<string>;
}

export const MAX_SIGNED_URL_SECONDS = 300;
export const DEFAULT_SIGNED_URL_SECONDS = 300;

export function clampSignedUrlSeconds(seconds: number | undefined): number {
  const value = seconds ?? DEFAULT_SIGNED_URL_SECONDS;
  if (!Number.isFinite(value) || value <= 0) return DEFAULT_SIGNED_URL_SECONDS;
  return Math.min(Math.floor(value), MAX_SIGNED_URL_SECONDS);
}
