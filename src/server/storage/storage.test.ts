import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readStorageConfig, setStorageForTesting } from "./index";
import { isValidStorageKey } from "./keys";
import { LocalDiskStorage } from "./local";
import { presignGetUrl } from "./r2-presign";
import { parseRange, servePrivateObject, servePublicObject } from "./serve";

let root: string;
let storage: LocalDiskStorage;

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "astitva-storage-"));
  storage = new LocalDiskStorage({ root, publicBaseUrl: "http://localhost:3000/media", sessionSecret: "test-secret-for-signing-media-urls-000000" });
  setStorageForTesting(storage);
});

afterAll(async () => {
  setStorageForTesting(undefined);
  await rm(root, { recursive: true, force: true });
});

describe("storage keys", () => {
  it("accepts only server-shaped keys", () => {
    expect(isValidStorageKey("img/cat/0123456789abcdef0123456789abcdef.jpg")).toBe(true);
    expect(isValidStorageKey("kyc/0190f1c2-7a0b-7cc1-8f00-1234567890ab/abcdef.pdf")).toBe(true);
    for (const bad of ["../secret.jpg", "img/../../etc/passwd.jpg", "/abs.jpg", "img\\x.jpg", "IMG/x.jpg", "img/x.exe", "img/x", "img//x.jpg", "img/%2e%2e/x.jpg"]) {
      expect(isValidStorageKey(bad), bad).toBe(false);
    }
  });
});

describe("LocalDiskStorage", () => {
  it("writes, reads, heads and deletes objects per bucket", async () => {
    const body = new TextEncoder().encode("%PDF-1.7 test");
    await storage.put("PRIVATE", "doc/test/abc123.pdf", body, { contentType: "application/pdf", cacheControl: "private, no-store" });
    expect(await storage.get("PUBLIC", "doc/test/abc123.pdf")).toBeNull();
    const stored = await storage.get("PRIVATE", "doc/test/abc123.pdf");
    expect(stored?.contentType).toBe("application/pdf");
    expect(Buffer.from(stored?.body ?? []).toString()).toBe("%PDF-1.7 test");
    expect(await storage.head("PRIVATE", "doc/test/abc123.pdf")).toEqual({ size: body.byteLength, contentType: "application/pdf" });
    await storage.delete("PRIVATE", "doc/test/abc123.pdf");
    expect(await storage.head("PRIVATE", "doc/test/abc123.pdf")).toBeNull();
  });

  it("refuses traversal keys before touching the disk", async () => {
    await expect(storage.put("PUBLIC", "../escape.jpg", new Uint8Array([1]), { contentType: "image/jpeg", cacheControl: "x" })).rejects.toThrow("Invalid storage key");
  });

  it("signs private URLs for at most five minutes and detects tampering", async () => {
    const url = new URL(await storage.signedUrl("doc/test/abc.pdf", { expiresInSeconds: 3600 }), "http://localhost");
    const exp = Number(url.searchParams.get("exp"));
    expect(exp - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(300);
    const sig = url.searchParams.get("sig");
    expect(storage.verifySignedUrl("doc/test/abc.pdf", { exp: String(exp), sig, dl: null })).toBe(true);
    expect(storage.verifySignedUrl("doc/test/abd.pdf", { exp: String(exp), sig, dl: null })).toBe(false);
    expect(storage.verifySignedUrl("doc/test/abc.pdf", { exp: String(exp + 1), sig, dl: null })).toBe(false);
    expect(storage.verifySignedUrl("doc/test/abc.pdf", { exp: String(exp), sig, dl: "other.pdf" })).toBe(false);
    expect(storage.verifySignedUrl("doc/test/abc.pdf", { exp: "100", sig, dl: null })).toBe(false);
  });
});

describe("HTTP delivery", () => {
  const glb = new Uint8Array(Buffer.from("glTF-not-really-but-served-as-bytes"));

  beforeAll(async () => {
    await storage.put("PUBLIC", "m3d/glb/00112233445566778899aabbccddeeff.glb", glb, { contentType: "model/gltf-binary", cacheControl: "x" });
    await storage.put("PRIVATE", "m3d/glb-original/ffeeddccbbaa99887766554433221100.glb", glb, { contentType: "model/gltf-binary", cacheControl: "x" });
  });

  it("serves public files with the explicit content type, nosniff and an immutable cache", async () => {
    const response = await servePublicObject(new Request("http://localhost:3000/media/m3d/glb/00112233445566778899aabbccddeeff.glb"), ["m3d", "glb", "00112233445566778899aabbccddeeff.glb"]);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("model/gltf-binary");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(glb);
  });

  it("answers range and conditional requests", async () => {
    const url = "http://localhost:3000/media/m3d/glb/00112233445566778899aabbccddeeff.glb";
    const segments = ["m3d", "glb", "00112233445566778899aabbccddeeff.glb"];
    const partial = await servePublicObject(new Request(url, { headers: { range: "bytes=0-3" } }), segments);
    expect(partial.status).toBe(206);
    expect(Buffer.from(await partial.arrayBuffer()).toString()).toBe("glTF");
    const etag = partial.headers.get("etag") ?? "";
    const cached = await servePublicObject(new Request(url, { headers: { "if-none-match": etag } }), segments);
    expect(cached.status).toBe(304);
    expect(parseRange("bytes=500-", 10)).toBe("invalid");
    expect(parseRange("bytes=-4", 10)).toEqual({ start: 6, end: 9 });
  });

  it("never serves a private object from the public route", async () => {
    const response = await servePublicObject(new Request("http://localhost:3000/media/m3d/glb-original/ffeeddccbbaa99887766554433221100.glb"), ["m3d", "glb-original", "ffeeddccbbaa99887766554433221100.glb"]);
    expect(response.status).toBe(404);
    const traversal = await servePublicObject(new Request("http://localhost:3000/media/x"), ["..", "private", "m3d", "glb-original", "ffeeddccbbaa99887766554433221100.glb"]);
    expect(traversal.status).toBe(404);
  });

  it("serves a private object only with a valid, unexpired signature", async () => {
    const key = "m3d/glb-original/ffeeddccbbaa99887766554433221100.glb";
    const segments = key.split("/");
    const unsigned = await servePrivateObject(new Request(`http://localhost:3000/api/v1/media/private/${key}`), segments);
    expect(unsigned.status).toBe(403);

    const signed = new URL(await storage.signedUrl(key), "http://localhost:3000");
    const ok = await servePrivateObject(new Request(signed), segments);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("private, no-store");
    expect(ok.headers.get("content-type")).toBe("model/gltf-binary");

    signed.searchParams.set("exp", String(Number(signed.searchParams.get("exp")) + 60));
    expect((await servePrivateObject(new Request(signed), segments)).status).toBe(403);
  });
});

describe("R2 presigned URLs (SigV4)", () => {
  it("matches AWS's published presigned-URL example", () => {
    // https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
    const url = presignGetUrl({
      host: "examplebucket.s3.amazonaws.com",
      path: "/test.txt",
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      region: "us-east-1",
      expiresInSeconds: 86400,
      now: new Date("2013-05-24T00:00:00Z"),
    });
    expect(url).toBe(
      "https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404",
    );
  });
});

describe("storage configuration", () => {
  const base = {
    APP_ENV: "local" as const,
    STORAGE_DRIVER: "local" as const,
    R2_ACCOUNT_ID: undefined,
    R2_ACCESS_KEY_ID: undefined,
    R2_SECRET_ACCESS_KEY: undefined,
    R2_BUCKET_PUBLIC: "astitva-public",
    R2_BUCKET_PRIVATE: "astitva-private",
    PUBLIC_MEDIA_BASE_URL: "http://localhost:3000/media/",
    SESSION_SECRET: "x".repeat(44),
  };

  it("uses local disk outside production", () => {
    expect(readStorageConfig(base, "/tmp/x")).toMatchObject({ driver: "local", root: "/tmp/x", publicBaseUrl: "http://localhost:3000/media" });
  });

  it("fails fast in production without R2", () => {
    expect(() => readStorageConfig({ ...base, APP_ENV: "production" })).toThrow(/R2 storage is required in production/);
    expect(() =>
      readStorageConfig({ ...base, APP_ENV: "production", STORAGE_DRIVER: "r2", R2_ACCOUNT_ID: "abc123", R2_ACCESS_KEY_ID: "id", R2_SECRET_ACCESS_KEY: "secret", PUBLIC_MEDIA_BASE_URL: "http://media.example" }),
    ).toThrow(/https/);
    expect(
      readStorageConfig({ ...base, APP_ENV: "production", STORAGE_DRIVER: "r2", R2_ACCOUNT_ID: "abc123", R2_ACCESS_KEY_ID: "id", R2_SECRET_ACCESS_KEY: "secret", PUBLIC_MEDIA_BASE_URL: "https://media.example" }),
    ).toMatchObject({ driver: "r2", bucketPrivate: "astitva-private" });
  });
});
