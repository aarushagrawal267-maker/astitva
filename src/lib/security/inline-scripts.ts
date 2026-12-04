/**
 * Hashes of the site's own inline scripts, allowed in the nonce-mode CSP next to the nonce. The root
 * layout's viewing-preferences head script (§6.14) is static and rendered into prerendered shells,
 * so it cannot carry a per-request nonce; its sha256 is allowed instead.
 * (src/lib/preferences/csp.ts computes the same value for server code; this copy avoids its
 * `server-only` import, which the proxy bundle cannot load.)
 */
import { createHash } from "node:crypto";
import { PREFERENCES_HEAD_SCRIPT } from "@/lib/preferences/head-script";

export function cspHashOf(script: string): string {
  return `'sha256-${createHash("sha256").update(script, "utf8").digest("base64")}'`;
}

export const INLINE_SCRIPT_HASHES: readonly string[] = [cspHashOf(PREFERENCES_HEAD_SCRIPT)];
