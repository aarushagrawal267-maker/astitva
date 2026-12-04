import "server-only";
import { IMMUTABLE_CACHE_CONTROL, PRIVATE_CACHE_CONTROL, contentDisposition, contentTypeForKey } from "./content-types";
import { getStorage } from "./index";
import { isValidStorageKey } from "./keys";
import { LocalDiskStorage } from "./local";

// HTTP delivery of stored objects for the local driver (§7.7, §20.2A):
//   - PUBLIC objects at /media/<key>: explicit content type, `nosniff`, one-year immutable
//     cache, strong ETag from the content-hashed name, single-range requests (3D viewers).
//     With the R2 driver, /media/<key> redirects to the CDN.
//   - PRIVATE objects only at /api/v1/media/private/<key>?exp&sig[&dl], with an unexpired HMAC
//     signature; `private, no-store`. There is no other route to a PRIVATE object: the public
//     route reads only the public directory.

const notFound = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function servePublicObject(request: Request, segments: readonly string[]): Promise<Response> {
  const key = segments.join("/");
  if (!isValidStorageKey(key)) return notFound();
  const storage = await getStorage();
  if (!(storage instanceof LocalDiskStorage)) {
    const target = storage.publicUrl(key);
    // Never redirect to ourselves (misconfigured PUBLIC_MEDIA_BASE_URL).
    if (new URL(target, request.url).pathname === new URL(request.url).pathname && new URL(target, request.url).host === new URL(request.url).host) return notFound();
    return new Response(null, { status: 308, headers: { location: target, "cache-control": IMMUTABLE_CACHE_CONTROL } });
  }

  const etag = `"${key.slice(key.lastIndexOf("/") + 1, key.lastIndexOf("."))}"`;
  const headers = new Headers({
    "content-type": contentTypeForKey(key) ?? "application/octet-stream",
    "cache-control": IMMUTABLE_CACHE_CONTROL,
    "x-content-type-options": "nosniff",
    etag,
    vary: "Origin",
  });
  const origin = request.headers.get("origin");
  if (origin !== null && origin === new URL(request.url).origin) headers.set("access-control-allow-origin", origin);
  if (request.headers.get("if-none-match") === etag) {
    const object = await storage.head("PUBLIC", key);
    return object ? new Response(null, { status: 304, headers }) : notFound();
  }

  const object = await storage.get("PUBLIC", key);
  if (!object) return notFound();
  return bytesResponse(request, object.body, headers);
}

export async function servePrivateObject(request: Request, segments: readonly string[]): Promise<Response> {
  const key = segments.join("/");
  const storage = await getStorage();
  // Only the local driver serves private files itself; R2 uses presigned URLs to the bucket.
  if (!(storage instanceof LocalDiskStorage) || !isValidStorageKey(key)) return notFound();
  const url = new URL(request.url);
  const dl = url.searchParams.get("dl");
  if (!storage.verifySignedUrl(key, { exp: url.searchParams.get("exp"), sig: url.searchParams.get("sig"), dl })) {
    return new Response("This link has expired or is not valid.", { status: 403, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  const object = await storage.get("PRIVATE", key);
  if (!object) return notFound();
  const contentType = contentTypeForKey(key) ?? "application/octet-stream";
  const headers = new Headers({
    "content-type": contentType,
    "cache-control": PRIVATE_CACHE_CONTROL,
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-robots-tag": "noindex, nofollow",
  });
  // Browsers' PDF viewers do not run inside a sandboxed document; everything else is sandboxed.
  if (contentType !== "application/pdf") headers.set("content-security-policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
  if (dl !== null) headers.set("content-disposition", contentDisposition(dl));
  return bytesResponse(request, object.body, headers);
}

/** Single byte range (RFC 9110 §14.2); null when absent, "invalid" when unsatisfiable. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | "invalid" | null {
  if (header === null) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return "invalid";
  let start: number;
  let end: number;
  if (match[1] === "") {
    const suffix = Number(match[2]);
    if (suffix === 0) return "invalid";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start > end || start >= size) return "invalid";
  return { start, end };
}

function bytesResponse(request: Request, body: Uint8Array, headers: Headers): Response {
  headers.set("accept-ranges", "bytes");
  const range = parseRange(request.headers.get("range"), body.byteLength);
  const isHead = request.method === "HEAD";
  if (range === "invalid") {
    headers.set("content-range", `bytes */${body.byteLength}`);
    return new Response(null, { status: 416, headers });
  }
  const slice = range === null ? body : body.subarray(range.start, range.end + 1);
  if (range !== null) headers.set("content-range", `bytes ${range.start}-${range.end}/${body.byteLength}`);
  headers.set("content-length", String(slice.byteLength));
  return new Response(isHead ? null : toArrayBuffer(slice), { status: range === null ? 200 : 206, headers });
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
