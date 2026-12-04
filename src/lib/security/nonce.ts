import "server-only";
import { headers } from "next/headers";

/**
 * The per-request CSP nonce set by src/proxy.ts on nonce-mode routes (src/lib/security/routes.ts
 * NONCE_ROUTE_PREFIXES), or undefined on static routes. Pass it to `<Script nonce>` for a
 * third-party script rendered by the server (payment SDK, Turnstile) on those routes. Scripts
 * inserted at runtime by an already-trusted script need nothing ('strict-dynamic').
 * Reading headers makes the calling route dynamic, which nonce-mode routes are anyway.
 */
export async function getCspNonce(): Promise<string | undefined> {
  return (await headers()).get("x-nonce") ?? undefined;
}
