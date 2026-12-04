import "server-only";
import { randomUUID } from "node:crypto";
import type { StaffRole } from "@/generated/prisma/enums";
import type { Permission } from "@/server/modules/identity";

export type { StaffRole, Permission };

/** Who is acting, resolved from the session by identity `getRequestContext()` (§7.2 step 2). */
export type Actor =
  | { kind: "anonymous" }
  | { kind: "customer"; userId: string; sessionId: string }
  | {
      kind: "staff";
      userId: string;
      staffId: string;
      sessionId: string;
      roles: StaffRole[];
      permissions: ReadonlySet<Permission>;
      stepUpAt: Date | null;
    };

/**
 * Non-request actors for audit and outbox work: jobs, cron and provider webhooks. Not part of
 * `Actor` (a request is never one of these); accepted wherever platform records who did something.
 */
export type SystemActor = { kind: "system"; source: "job" | "cron" | "webhook" | "seed"; name: string };

export type AuditActor = Actor | SystemActor;

export type RequestContext = {
  requestId: string;
  actor: Actor;
  ipHash: string | null;
  userAgent: string | null;
};

export const ANONYMOUS: Actor = Object.freeze({ kind: "anonymous" });

export function systemActor(name: string, source: SystemActor["source"] = "job"): SystemActor {
  return { kind: "system", source, name };
}

const REQUEST_ID_RE = /^[A-Za-z0-9._:-]{8,128}$/;

/** Accept a well-formed incoming `x-request-id`, otherwise generate one (§7.15). */
export function resolveRequestId(incoming?: string | null): string {
  if (incoming && REQUEST_ID_RE.test(incoming)) return incoming;
  return newRequestId();
}

export function newRequestId(): string {
  return `req_${randomUUID().replaceAll("-", "")}`;
}

/** Context for code that runs outside a request (jobs, cron, scripts). */
export function systemContext(requestId?: string): RequestContext {
  return { requestId: requestId ?? newRequestId(), actor: ANONYMOUS, ipHash: null, userAgent: null };
}
