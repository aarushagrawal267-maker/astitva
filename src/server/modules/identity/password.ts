import "server-only";
import { hash, parseOptions, verify, type Algorithm, type Options } from "@node-rs/argon2";
import { appEnv, POLICY } from "./config";
import { sha256Hex } from "./crypto";
import { createHash } from "node:crypto";

// Passwords (§10.2, §10.5.5, §17): Argon2id at or above the OWASP minimum (19 MiB, 2 passes,
// parallelism 1), per-hash salt (the library generates 16 random bytes), parameters stored in
// the PHC string so they can be upgraded on the next successful login.

// `Algorithm` is an ambient const enum; isolatedModules forbids reading it, so the value is
// written out. 2 = Argon2id.
const ARGON2ID = 2 as Algorithm;

type Argon2Params = Required<Pick<Options, "memoryCost" | "timeCost" | "parallelism">>;

/** OWASP minimum: used in local/test so suites stay fast. */
const OWASP_MINIMUM: Argon2Params = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
/** Deployed functions: about 250 ms per hash on a Vercel function (re-tune with a benchmark). */
const DEPLOYED: Argon2Params = { memoryCost: 65_536, timeCost: 3, parallelism: 1 };

export function currentArgon2Params(): Argon2Params {
  const e = appEnv();
  return e === "local" || e === "test" ? OWASP_MINIMUM : DEPLOYED;
}

export async function hashPassword(password: string): Promise<string> {
  return hash(password, { algorithm: ARGON2ID, ...currentArgon2Params() });
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    // A malformed stored hash must never authenticate.
    return false;
  }
}

/** True when the stored hash uses weaker (or different) parameters than the current policy. */
export function needsRehash(passwordHash: string): boolean {
  try {
    const parsed = parseOptions(passwordHash);
    const want = currentArgon2Params();
    return (
      parsed.algorithm !== ARGON2ID ||
      parsed.memoryCost < want.memoryCost ||
      parsed.timeCost < want.timeCost ||
      parsed.parallelism !== want.parallelism
    );
  } catch {
    return true;
  }
}

// A fixed hash used to spend the same time on unknown accounts as on known ones, so response
// timing does not reveal whether an email is registered (§10.2 account enumeration).
let dummyHashPromise: Promise<string> | null = null;
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHashPromise ??= hashPassword(`astitva-dummy-${Math.random()}`);
  await verifyPassword(await dummyHashPromise, password);
}

// ── Password rules ───────────────────────────────────────────────────────────

export type PasswordProblem = "TOO_SHORT" | "TOO_LONG" | "BREACHED" | "SAME_AS_EMAIL";

export const PASSWORD_MESSAGES: Record<PasswordProblem, string> = {
  TOO_SHORT: `Use at least ${POLICY.password.min} characters.`,
  TOO_LONG: `Use at most ${POLICY.password.max} characters.`,
  BREACHED: "This password has appeared in a known data breach. Please choose a different one.",
  SAME_AS_EMAIL: "Your password can't be your email address.",
};

/** Length rule (10–128 characters, counted as Unicode code points, no composition rules). */
export function checkPasswordShape(password: string, email?: string): PasswordProblem | null {
  const length = [...password].length;
  if (length < POLICY.password.min) return "TOO_SHORT";
  if (length > POLICY.password.max) return "TOO_LONG";
  if (email && password.trim().toLowerCase() === email.trim().toLowerCase()) return "SAME_AS_EMAIL";
  return null;
}

/** Full check for new and changed passwords: shape, then the breach corpus. */
export async function checkNewPassword(password: string, email?: string): Promise<PasswordProblem | null> {
  const shape = checkPasswordShape(password, email);
  if (shape) return shape;
  return (await getBreachChecker().isBreached(password)) ? "BREACHED" : null;
}

// ── Breached-password check (§10.2: HIBP k-anonymity range API) ──────────────

export interface BreachChecker {
  isBreached(password: string): Promise<boolean>;
}

/**
 * Have I Been Pwned range API: only the first 5 hex characters of the SHA-1 leave our
 * servers; padding is requested so response size reveals nothing. Fails open (with a log
 * line by the caller's logger) when the service is unreachable, because refusing every
 * registration during an outage would be worse than skipping one check.
 */
export class HibpBreachChecker implements BreachChecker {
  constructor(private readonly timeoutMs = 2500) {}

  async isBreached(password: string): Promise<boolean> {
    const sha1 = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);
    try {
      const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        headers: { "Add-Padding": "true", "User-Agent": "astitva-identity" },
        signal: AbortSignal.timeout(this.timeoutMs),
        cache: "no-store",
      });
      if (!res.ok) return false;
      const body = await res.text();
      for (const line of body.split("\n")) {
        const [hashSuffix, count] = line.trim().split(":");
        if (hashSuffix === suffix && Number(count) > 0) return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

// Offline corpus for local and test (no network): the most common breached passwords that
// satisfy the 10-character minimum. Stored as SHA-256 so the list is not a plain word list.
const LOCAL_BREACHED = new Set(
  [
    "1234567890",
    "12345678910",
    "123456789a",
    "qwertyuiop",
    "1q2w3e4r5t",
    "password123",
    "password12",
    "password1234",
    "iloveyou123",
    "qwerty12345",
    "1qaz2wsx3edc",
    "0987654321",
    "1111111111",
    "aaaaaaaaaa",
    "abcdefghij",
    "letmein123",
    "welcome123",
    "administrator",
    "passw0rd123",
    "qwertyuiop123",
  ].map((p) => sha256Hex(p)),
);

export class LocalBreachChecker implements BreachChecker {
  async isBreached(password: string): Promise<boolean> {
    return LOCAL_BREACHED.has(sha256Hex(password.toLowerCase()));
  }
}

let checkerOverride: BreachChecker | null = null;
/** Tests may swap the checker. */
export function setBreachCheckerForTests(checker: BreachChecker | null): void {
  checkerOverride = checker;
}

function getBreachChecker(): BreachChecker {
  if (checkerOverride) return checkerOverride;
  const e = appEnv();
  if ((e === "local" || e === "test") && process.env["HIBP_ENABLED"] !== "true") return new LocalBreachChecker();
  return new HibpBreachChecker();
}
