import "server-only";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { contentDisposition, contentTypeForKey } from "./content-types";
import { assertValidStorageKey } from "./keys";
import { presignGetUrl } from "./r2-presign";
import { clampSignedUrlSeconds, type ObjectHead, type PutOptions, type SignedUrlOptions, type StorageAdapter, type StorageBucket, type StoredObject } from "./types";

export type R2Options = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketPublic: string;
  bucketPrivate: string;
  /** CDN base for the PUBLIC bucket, e.g. https://media.<domain> (§20.2A). */
  publicBaseUrl: string;
};

/**
 * Cloudflare R2 through its S3-compatible API (endpoint https://<account>.r2.cloudflarestorage.com,
 * region "auto", path-style addressing). Content type and Cache-Control are set explicitly on
 * every object (§20.2A); PRIVATE objects are reachable only through presigned GET URLs of 5
 * minutes or less (§7.7).
 */
export class R2Storage implements StorageAdapter {
  readonly driver = "r2" as const;
  readonly #client: S3Client;
  readonly #options: R2Options;
  readonly #host: string;

  constructor(options: R2Options) {
    this.#options = { ...options, publicBaseUrl: options.publicBaseUrl.replace(/\/+$/, "") };
    this.#host = `${options.accountId}.r2.cloudflarestorage.com`;
    this.#client = new S3Client({
      region: "auto",
      endpoint: `https://${this.#host}`,
      forcePathStyle: true,
      credentials: { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey },
    });
  }

  #bucket(bucket: StorageBucket): string {
    return bucket === "PUBLIC" ? this.#options.bucketPublic : this.#options.bucketPrivate;
  }

  async put(bucket: StorageBucket, key: string, body: Uint8Array, options: PutOptions): Promise<void> {
    assertValidStorageKey(key);
    await this.#client.send(
      new PutObjectCommand({
        Bucket: this.#bucket(bucket),
        Key: key,
        Body: body,
        ContentType: options.contentType,
        CacheControl: options.cacheControl,
        ContentLength: body.byteLength,
      }),
    );
  }

  async get(bucket: StorageBucket, key: string): Promise<StoredObject | null> {
    assertValidStorageKey(key);
    try {
      const result = await this.#client.send(new GetObjectCommand({ Bucket: this.#bucket(bucket), Key: key }));
      if (!result.Body) return null;
      const body = await result.Body.transformToByteArray();
      return { body, size: body.byteLength, contentType: result.ContentType ?? contentTypeForKey(key) ?? "application/octet-stream" };
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }

  async head(bucket: StorageBucket, key: string): Promise<ObjectHead | null> {
    assertValidStorageKey(key);
    try {
      const result = await this.#client.send(new HeadObjectCommand({ Bucket: this.#bucket(bucket), Key: key }));
      return { size: Number(result.ContentLength ?? 0), contentType: result.ContentType ?? contentTypeForKey(key) ?? "application/octet-stream" };
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }

  async delete(bucket: StorageBucket, key: string): Promise<void> {
    assertValidStorageKey(key);
    await this.#client.send(new DeleteObjectCommand({ Bucket: this.#bucket(bucket), Key: key }));
  }

  publicUrl(key: string): string {
    assertValidStorageKey(key);
    return `${this.#options.publicBaseUrl}/${key}`;
  }

  async signedUrl(key: string, options: SignedUrlOptions = {}): Promise<string> {
    assertValidStorageKey(key);
    const query: Record<string, string> = {};
    if (options.downloadName) query["response-content-disposition"] = contentDisposition(options.downloadName);
    return presignGetUrl({
      host: this.#host,
      path: `/${this.#options.bucketPrivate}/${key}`,
      accessKeyId: this.#options.accessKeyId,
      secretAccessKey: this.#options.secretAccessKey,
      region: "auto",
      expiresInSeconds: clampSignedUrlSeconds(options.expiresInSeconds),
      now: new Date(),
      query,
    });
  }
}

function isMissing(error: unknown): boolean {
  return error instanceof S3ServiceException && (error.name === "NoSuchKey" || error.name === "NotFound" || error.$metadata.httpStatusCode === 404);
}
