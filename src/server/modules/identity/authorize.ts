import "server-only";
import { after } from "next/server";
import { AppError } from "@/server/core/errors";
import type { Actor, RequestContext } from "@/server/core/context";
import { withTransaction } from "@/server/core/tx";
import { logger } from "@/server/core/logger";
import { recordAudit } from "@/server/modules/platform";
import { STEP_UP_MAX_AGE_SECONDS, type Permission } from "./permissions";

// Authorization guards (§10.7). Checked in the domain layer, not only in the UI.

/**
 * Does the actor hold the permission? `resource` is accepted for the resource-scoped grants of
 * §10.11 (future artisan accounts); staff grants are role-wide today, and the data slices of
 * the §10.7 notes are applied by the owning module (see `permissionScope`).
 */
export function can(actor: Actor, permission: Permission, resource?: { type: string; id: string }): boolean {
  void resource;
  if (actor.kind !== "staff") return false;
  return actor.permissions.has(permission);
}

function split(subject: Actor | RequestContext): { actor: Actor; requestId?: string; ipHash: string | null } {
  if ("actor" in subject) return { actor: subject.actor, requestId: subject.requestId, ipHash: subject.ipHash };
  return { actor: subject, ipHash: null };
}

const pendingDenials = new Set<Promise<void>>();

async function writeDenial(actor: Actor, permission: string, requestId: string | undefined, ipHash: string | null): Promise<void> {
  try {
    await withTransaction((tx) =>
      recordAudit(tx, {
        actor,
        action: "access.denied",
        entityType: "Permission",
        entityId: permission,
        after: { permission },
        requestId: requestId ?? null,
        ipHash,
      }),
    );
  } catch (error) {
    logger.error({ err: error, permission }, "failed to record access.denied");
  }
}

/** Record an `access.denied` audit entry and wait for it (used by the async guard). */
export async function recordAccessDenied(subject: Actor | RequestContext, permission: string): Promise<void> {
  const { actor, requestId, ipHash } = split(subject);
  await writeDenial(actor, permission, requestId, ipHash);
}

/** Tests and request teardown: wait for denial audits started by `requirePermission`. */
export async function flushAccessDeniedAudits(): Promise<void> {
  await Promise.all([...pendingDenials]);
}

/**
 * Throw FORBIDDEN unless the actor holds the permission. Synchronous on purpose: a forgotten
 * `await` can never turn a denial into a pass. The `access.denied` audit entry is written in
 * its own transaction (a denial has no business transaction to join), started immediately and
 * kept alive past the response with `after()` when running inside a request.
 * Anonymous callers get UNAUTHENTICATED (the console sends them to sign in).
 */
export function requirePermission(subject: Actor | RequestContext, permission: Permission): void {
  const { actor, requestId, ipHash } = split(subject);
  if (can(actor, permission)) return;
  const write = writeDenial(actor, permission, requestId, ipHash);
  pendingDenials.add(write);
  void write.finally(() => pendingDenials.delete(write));
  try {
    after(() => write);
  } catch {
    // Outside a request scope (tests, jobs): the promise above still completes.
  }
  if (actor.kind === "anonymous") throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  throw new AppError("FORBIDDEN", "You don't have permission for this. It has been recorded.", {
    details: { permission },
  });
}

/** Async variant that waits until the denial is recorded before throwing. */
export async function authorize(subject: Actor | RequestContext, permission: Permission): Promise<void> {
  const { actor } = split(subject);
  if (can(actor, permission)) return;
  await recordAccessDenied(subject, permission);
  if (actor.kind === "anonymous") throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  throw new AppError("FORBIDDEN", "You don't have permission for this. It has been recorded.", {
    details: { permission },
  });
}

/** Require any one of several permissions (e.g. a screen that serves two roles). */
export function requireAnyPermission(subject: Actor | RequestContext, permissions: readonly Permission[]): void {
  const { actor } = split(subject);
  if (permissions.some((p) => can(actor, p))) return;
  requirePermission(subject, permissions[0] ?? "staff.manage");
}

/** True when the staff actor completed a TOTP step-up within `maxAgeSeconds`. */
export function hasFreshStepUp(actor: Actor, maxAgeSeconds = STEP_UP_MAX_AGE_SECONDS, now = new Date()): boolean {
  if (actor.kind !== "staff" || !actor.stepUpAt) return false;
  const age = now.getTime() - actor.stepUpAt.getTime();
  return age >= -5_000 && age <= maxAgeSeconds * 1000;
}

/**
 * Step-up guard (§10.4): a fresh TOTP within the last 5 minutes (default) before sensitive
 * actions. Throws STEP_UP_REQUIRED; the UI prompts inline and retries.
 */
export function requireStepUp(subject: Actor | RequestContext, maxAgeSeconds = STEP_UP_MAX_AGE_SECONDS, now = new Date()): void {
  const { actor } = split(subject);
  if (actor.kind !== "staff") throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  if (!hasFreshStepUp(actor, maxAgeSeconds, now)) {
    throw new AppError("STEP_UP_REQUIRED", "Please confirm with a code from your authenticator app.", {
      details: { maxAgeSeconds },
    });
  }
}

/** Narrow to a staff actor or throw UNAUTHENTICATED. */
export function requireStaff(subject: Actor | RequestContext): Extract<Actor, { kind: "staff" }> {
  const { actor } = split(subject);
  if (actor.kind !== "staff") throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return actor;
}

/** Narrow to a signed-in customer or throw UNAUTHENTICATED. */
export function requireCustomer(subject: Actor | RequestContext): Extract<Actor, { kind: "customer" }> {
  const { actor } = split(subject);
  if (actor.kind !== "customer") throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return actor;
}
