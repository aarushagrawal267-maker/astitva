import "server-only";
import { createHash } from "node:crypto";
import { PREFERENCES_HEAD_SCRIPT } from "./head-script";

/**
 * CSP source for the inline head script, e.g. `'sha256-…'`. The security layer adds it to
 * `script-src` beside the per-request nonce (§17), so the root layout never has to read the nonce
 * and routes stay static.
 */
export function preferencesHeadScriptCspSource(): string {
  return `'sha256-${createHash("sha256").update(PREFERENCES_HEAD_SCRIPT, "utf8").digest("base64")}'`;
}
