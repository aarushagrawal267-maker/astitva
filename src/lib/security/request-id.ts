/**
 * Request IDs (§7.15 "Logs are structured JSON with a requestId: taken from the incoming
 * x-request-id header or generated, echoed in responses"; §9 format `req_01J…`).
 *
 * Format: `req_` + 26 Crockford base32 characters (a ULID: 48-bit millisecond time + 80 random
 * bits), so IDs sort by time in logs. An incoming header is reused only when it is short and made
 * of safe characters, so it cannot inject into logs or headers.
 */

export const REQUEST_ID_HEADER = "x-request-id";

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const INCOMING_RE = /^[A-Za-z0-9_.:-]{8,128}$/;

export function generateRequestId(now: number = Date.now()): string {
  let time = "";
  let t = Math.max(0, Math.floor(now));
  for (let i = 0; i < 10; i++) {
    time = CROCKFORD.charAt(t % 32) + time;
    t = Math.floor(t / 32);
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let random = "";
  for (let i = 0; i < 16; i++) random += CROCKFORD.charAt((bytes[i] ?? 0) % 32);
  return `req_${time}${random}`;
}

export function isValidIncomingRequestId(value: string | null | undefined): value is string {
  return typeof value === "string" && INCOMING_RE.test(value);
}

/** Reuse a well-formed incoming ID (load balancer, upstream service), otherwise generate one. */
export function resolveRequestId(incoming: string | null | undefined): string {
  return isValidIncomingRequestId(incoming) ? incoming : generateRequestId();
}
