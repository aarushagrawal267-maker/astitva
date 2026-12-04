import "server-only";
import { readStorageConfig } from "./config";
import { LocalDiskStorage } from "./local";
import type { StorageAdapter } from "./types";

// Storage entry point (§7.7, brief rule 7). `getStorage()` returns the configured adapter:
// LocalDiskStorage (./.storage/{public,private}) unless STORAGE_DRIVER=r2; production refuses
// to start without R2. The R2 adapter (and the AWS SDK) is loaded only when configured.

export type { StorageAdapter, StorageBucket, PutOptions, StoredObject, ObjectHead, SignedUrlOptions } from "./types";
export { MAX_SIGNED_URL_SECONDS } from "./types";
export { CONTENT_TYPES, contentTypeForKey, contentTypeForExtension, contentDisposition, IMMUTABLE_CACHE_CONTROL, PRIVATE_CACHE_CONTROL } from "./content-types";
export type { StoredExtension } from "./content-types";
export { isValidStorageKey } from "./keys";
export { LocalDiskStorage, LOCAL_PRIVATE_ROUTE } from "./local";
export { readStorageConfig } from "./config";

const globalForStorage = globalThis as unknown as { astitvaStorage?: StorageAdapter };

export async function getStorage(): Promise<StorageAdapter> {
  if (globalForStorage.astitvaStorage) return globalForStorage.astitvaStorage;
  const config = readStorageConfig();
  let adapter: StorageAdapter;
  if (config.driver === "r2") {
    const { R2Storage } = await import("./r2");
    adapter = new R2Storage(config);
  } else {
    adapter = new LocalDiskStorage({ root: config.root, publicBaseUrl: config.publicBaseUrl, sessionSecret: config.sessionSecret });
  }
  globalForStorage.astitvaStorage = adapter;
  return adapter;
}

/** Replaces the process-wide adapter (tests use a LocalDiskStorage in a temporary directory). */
export function setStorageForTesting(adapter: StorageAdapter | undefined): void {
  if (adapter === undefined) delete globalForStorage.astitvaStorage;
  else globalForStorage.astitvaStorage = adapter;
}
