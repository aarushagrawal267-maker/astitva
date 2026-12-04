import { POLICY } from "./config";

// Brute-force protection (§10.5), as pure functions over User.failedLoginCount / lockedUntil.
//
// - After 3 consecutive failures every further attempt waits 1 s, 2 s, 4 s … capped at 30 s
//   (the "progressive delay" is enforced by refusing attempts until lockedUntil).
// - The 10th failure within 15 minutes sets a 15-minute soft lock and triggers the owner
//   email ("someone tried to sign in", with a reset link). Never a permanent lock.
// - Failures older than the 15-minute window no longer count: the counter restarts.
// All refusals return the same generic message as a wrong password (no enumeration).

export type LockoutState = {
  failedLoginCount: number;
  lockedUntil: Date | null;
  /** Time of the most recent failure (User.lastFailedLoginAt; see SCHEMA note in service). */
  lastFailedAt: Date | null;
};

export function isLocked(state: Pick<LockoutState, "lockedUntil">, now: Date): boolean {
  return state.lockedUntil !== null && state.lockedUntil.getTime() > now.getTime();
}

/** Delay imposed after the n-th consecutive failure (0 for the first three). */
export function progressiveDelayMs(failures: number): number {
  const { delayAfter, delayCapMs } = POLICY.lockout;
  if (failures < delayAfter) return 0;
  const exponent = failures - delayAfter; // 3rd failure → 1 s, 4th → 2 s, …
  return Math.min(1000 * 2 ** exponent, delayCapMs);
}

export type FailureOutcome = {
  failedLoginCount: number;
  lockedUntil: Date | null;
  /** True exactly once: when this failure starts a soft lock (send the owner email). */
  softLocked: boolean;
};

export function registerFailure(state: LockoutState, now: Date): FailureOutcome {
  const { windowMs, softLockAfter, softLockMs } = POLICY.lockout;
  const withinWindow = state.lastFailedAt !== null && now.getTime() - state.lastFailedAt.getTime() <= windowMs;
  const failures = (withinWindow ? state.failedLoginCount : 0) + 1;
  if (failures >= softLockAfter) {
    // The counter restarts after a soft lock so the next lock needs another 10 failures.
    return { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + softLockMs), softLocked: true };
  }
  const delay = progressiveDelayMs(failures);
  return { failedLoginCount: failures, lockedUntil: delay > 0 ? new Date(now.getTime() + delay) : null, softLocked: false };
}

export function registerSuccess(): Pick<LockoutState, "failedLoginCount" | "lockedUntil"> {
  return { failedLoginCount: 0, lockedUntil: null };
}
