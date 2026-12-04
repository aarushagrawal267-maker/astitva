import "server-only";
import path from "node:path";
import { env as processEnv, type Env } from "@/server/core/env";

// Storage configuration derived from the validated environment (§7.13, core/env.ts). Production
// refuses to start without R2 (brief rule 7; core/env also enforces STORAGE_DRIVER=r2 there):
// the local disk adapter is for local, test, preview and staging only.

export type LocalStorageConfig = {
  driver: "local";
  root: string;
  /** Root-relative or absolute base for public files, without trailing slash. */
  publicBaseUrl: string;
  sessionSecret: string;
};

export type R2StorageConfig = {
  driver: "r2";
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketPublic: string;
  bucketPrivate: string;
  publicBaseUrl: string;
};

export type StorageConfig = LocalStorageConfig | R2StorageConfig;

type StorageEnv = Pick<
  Env,
  "APP_ENV" | "STORAGE_DRIVER" | "R2_ACCOUNT_ID" | "R2_ACCESS_KEY_ID" | "R2_SECRET_ACCESS_KEY" | "R2_BUCKET_PUBLIC" | "R2_BUCKET_PRIVATE" | "PUBLIC_MEDIA_BASE_URL" | "SESSION_SECRET"
>;

export function readStorageConfig(e: StorageEnv = processEnv, localRoot = path.join(process.cwd(), ".storage")): StorageConfig {
  const isProduction = e.APP_ENV === "production";
  const publicBaseUrl = e.PUBLIC_MEDIA_BASE_URL.replace(/\/+$/, "");

  if (e.STORAGE_DRIVER === "r2" || isProduction) {
    const missing = [
      e.STORAGE_DRIVER === "r2" ? null : "STORAGE_DRIVER=r2",
      e.R2_ACCOUNT_ID ? null : "R2_ACCOUNT_ID",
      e.R2_ACCESS_KEY_ID ? null : "R2_ACCESS_KEY_ID",
      e.R2_SECRET_ACCESS_KEY ? null : "R2_SECRET_ACCESS_KEY",
    ].filter((name): name is string => name !== null);
    if (missing.length > 0) throw new Error(`R2 storage is required${isProduction ? " in production" : ""}; missing: ${missing.join(", ")}`);
    if (!/^[a-zA-Z0-9]{1,64}$/.test(e.R2_ACCOUNT_ID ?? "")) throw new Error("R2_ACCOUNT_ID is malformed");
    if (isProduction && !publicBaseUrl.startsWith("https://")) throw new Error("PUBLIC_MEDIA_BASE_URL must be an https CDN URL in production");
    return {
      driver: "r2",
      accountId: e.R2_ACCOUNT_ID as string,
      accessKeyId: e.R2_ACCESS_KEY_ID as string,
      secretAccessKey: e.R2_SECRET_ACCESS_KEY as string,
      bucketPublic: e.R2_BUCKET_PUBLIC,
      bucketPrivate: e.R2_BUCKET_PRIVATE,
      publicBaseUrl,
    };
  }

  return { driver: "local", root: path.resolve(localRoot), publicBaseUrl, sessionSecret: e.SESSION_SECRET };
}
