import "server-only";
import { createHash, createHmac } from "node:crypto";

// AWS Signature Version 4 query-string presigning for a GET (the scheme R2 accepts for
// presigned URLs). Implemented here because @aws-sdk/s3-request-presigner is not a project
// dependency; it is small, pure and tested against AWS's published example (r2-presign.test.ts).

export type PresignGetInput = {
  host: string;
  /** Path of the object, unencoded, starting with "/" (path-style: "/<bucket>/<key>"). */
  path: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  expiresInSeconds: number;
  now: Date;
  /** Extra signed query parameters, e.g. response-content-disposition. */
  query?: Record<string, string>;
};

export function presignGetUrl(input: PresignGetInput): string {
  const amzDate = input.now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${input.region}/s3/aws4_request`;
  const params: Record<string, string> = {
    ...input.query,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${input.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(input.expiresInSeconds),
    "X-Amz-SignedHeaders": "host",
  };
  const canonicalQuery = Object.keys(params)
    .sort()
    .map((name) => `${uriEncode(name)}=${uriEncode(params[name] ?? "")}`)
    .join("&");
  const canonicalUri = input.path.split("/").map(uriEncode).join("/");
  const canonicalRequest = ["GET", canonicalUri, canonicalQuery, `host:${input.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const signingKey = ["s3", "aws4_request"].reduce<Buffer>(
    (key, part) => hmac(key, part),
    hmac(hmac(Buffer.from(`AWS4${input.secretAccessKey}`, "utf8"), date), input.region),
  );
  const signature = createHmac("sha256", signingKey).update(stringToSign, "utf8").digest("hex");
  return `https://${input.host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/** RFC 3986 encoding as SigV4 requires: everything except A-Z a-z 0-9 - _ . ~ is percent-encoded. */
function uriEncode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function hmac(key: Buffer, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: string): string {
  return createHash("sha256").update(data, "utf8").digest("hex");
}
