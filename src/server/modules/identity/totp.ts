import "server-only";
import { generate, generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";
import { randomBytes } from "node:crypto";
import { sha256Hex } from "./crypto";
import { POLICY } from "./config";

// TOTP (RFC 6238) for staff (§10.4): SHA-1, 6 digits, 30-second period (the parameters every
// authenticator app supports). Verification accepts one step of clock drift either side and
// rejects any step at or before the last accepted one, so a code cannot be replayed.

export const TOTP_PERIOD_SECONDS = 30;
/** One period either side (±30 s) for clock drift. */
export const TOTP_DRIFT_SECONDS = 30;
export const TOTP_ISSUER = "ASTITVA";

export function newTotpSecret(): string {
  // 20 bytes = 160 bits, the RFC 4226 recommendation; base32 for authenticator apps.
  return generateSecret({ length: 20 });
}

export function totpUri(secretBase32: string, accountLabel: string): string {
  return generateURI({ issuer: TOTP_ISSUER, label: accountLabel, secret: secretBase32 });
}

/** QR code as an inline SVG string (rendered by the enrolment screen). */
export async function totpQrSvg(otpauthUri: string): Promise<string> {
  return QRCode.toString(otpauthUri, { type: "svg", errorCorrectionLevel: "M", margin: 1 });
}

export type TotpCheck = { valid: true; timeStep: number } | { valid: false };

/**
 * Verify a 6-digit code. `afterTimeStep` is TwoFactorCredential.lastUsedStep: a code whose
 * time step is not newer is refused (replay protection, §8.3).
 */
export async function checkTotp(
  secretBase32: string,
  code: string,
  opts: { afterTimeStep?: number | null; nowMs?: number } = {},
): Promise<TotpCheck> {
  const token = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(token)) return { valid: false };
  const epoch = Math.floor((opts.nowMs ?? Date.now()) / 1000);
  const result = await verify({
    secret: secretBase32,
    token,
    epoch,
    period: TOTP_PERIOD_SECONDS,
    epochTolerance: TOTP_DRIFT_SECONDS,
    ...(opts.afterTimeStep != null ? { afterTimeStep: opts.afterTimeStep } : {}),
  });
  if (!result.valid) return { valid: false };
  // The functional verify returns the HOTP/TOTP union; the TOTP branch carries timeStep.
  const step = "timeStep" in result ? result.timeStep : Math.floor(epoch / TOTP_PERIOD_SECONDS);
  return { valid: true, timeStep: step };
}

/** Generate the current code (tests and local tooling only). */
export async function currentTotp(secretBase32: string, nowMs = Date.now()): Promise<string> {
  return generate({ secret: secretBase32, epoch: Math.floor(nowMs / 1000), period: TOTP_PERIOD_SECONDS });
}

// ── Recovery codes (§10.4: ten single-use codes, stored hashed, shown once) ──

const RECOVERY_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32

function recoveryCode(): string {
  const bytes = randomBytes(10);
  let out = "";
  for (const b of bytes) out += RECOVERY_ALPHABET[b & 31];
  return `${out.slice(0, 5)}-${out.slice(5, 10)}`;
}

export function normaliseRecoveryCode(input: string): string {
  const compact = input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  return compact.length === 10 ? `${compact.slice(0, 5)}-${compact.slice(5)}` : compact;
}

export function hashRecoveryCode(code: string): string {
  return sha256Hex(`recovery:${normaliseRecoveryCode(code)}`);
}

export function newRecoveryCodes(): { codes: string[]; hashes: string[] } {
  const codes = Array.from({ length: POLICY.recoveryCodeCount }, recoveryCode);
  return { codes, hashes: codes.map(hashRecoveryCode) };
}

export function looksLikeRecoveryCode(input: string): boolean {
  return /^[0-9A-Za-z]{5}-?[0-9A-Za-z]{5}$/.test(input.trim());
}
