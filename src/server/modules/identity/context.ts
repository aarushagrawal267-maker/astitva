import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { ANONYMOUS, resolveRequestId, type Actor, type RequestContext } from "@/server/core/context";
import { hashIp } from "./crypto";
import { readSessionCookie } from "./cookies";
import { findLiveSession, touchSession, type LoadedSession } from "./sessions";
import { permissionsForRoles, type StaffRole } from "./permissions";

// Request context (§7.2 step 2): who is acting, resolved from the session cookie.
//
// Surfaces: the staff cookie is honoured only on the admin surface (/admin and
// /api/v1/admin), and the customer cookie only elsewhere (§10.4: staff sessions never ride on
// customer pages, customer sessions never reach the console).

export type Surface = "public" | "admin";

const ADMIN_PATH = /^\/(?:admin(?:\/|$)|api\/v1\/admin(?:\/|$))/;

export function surfaceForPath(pathname: string | null | undefined): Surface {
  return pathname && ADMIN_PATH.test(pathname) ? "admin" : "public";
}

function pathFromUrlish(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value, "http://internal.invalid").pathname;
  } catch {
    return null;
  }
}

/**
 * Infer the surface of the current request. Preference order: an explicit pathname header set
 * by the proxy (`x-astitva-pathname`), then the Referer of a Server Action POST (the page the
 * form lives on), then Next's `next-url` header. Inference only selects which cookie is read;
 * it never grants anything by itself.
 */
function inferSurface(h: Headers): Surface {
  const candidates = [h.get("x-astitva-pathname"), pathFromUrlish(h.get("referer")), pathFromUrlish(h.get("next-url"))];
  for (const path of candidates) if (path) return surfaceForPath(path);
  return "public";
}

export function clientIp(h: Headers): string | null {
  const cf = h.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return h.get("x-real-ip")?.trim() || null;
}

/** Build the Actor for a live session row (pure; exported for tests). */
export function actorFromSession(session: LoadedSession): Actor {
  const user = session.user;
  if (!user || user.status !== "ACTIVE") return ANONYMOUS;
  if (session.kind === "CUSTOMER") {
    if (user.kind !== "CUSTOMER") return ANONYMOUS;
    return { kind: "customer", userId: user.id, sessionId: session.id };
  }
  // STAFF: no permissions until 2FA completes (§10.4); deactivation is immediate.
  const staff = user.staffMember;
  if (user.kind !== "STAFF" || !staff || !staff.active || !session.twoFactorAt) return ANONYMOUS;
  const roles: StaffRole[] = [staff.role];
  return {
    kind: "staff",
    userId: user.id,
    staffId: staff.id,
    sessionId: session.id,
    roles,
    permissions: permissionsForRoles(roles),
    stepUpAt: session.stepUpAt,
  };
}

async function resolve(surface: Surface | undefined): Promise<RequestContext> {
  const h = await headers();
  const requestId = resolveRequestId(h.get("x-request-id"));
  const ipHash = hashIp(clientIp(h));
  const userAgent = h.get("user-agent")?.slice(0, 512) ?? null;
  const effective = surface ?? inferSurface(h);
  const kind = effective === "admin" ? "STAFF" : "CUSTOMER";
  const token = await readSessionCookie(kind);
  let actor: Actor = ANONYMOUS;
  if (token) {
    const now = new Date();
    const session = await findLiveSession(token, kind, now);
    if (session) {
      actor = actorFromSession(session);
      if (actor.kind !== "anonymous") await touchSession(session, now);
    }
  }
  return { requestId, actor, ipHash, userAgent };
}

const resolveCached = cache(resolve);

/**
 * The current request's context. Used by Server Actions, Route Handlers and pages. Pass
 * `{ surface: "admin" }` from admin code (and `"public"` from public code) to make the cookie
 * choice explicit; without it the surface is inferred from the request path.
 * Memoised per request (React `cache`).
 */
export async function getRequestContext(opts: { surface?: Surface } = {}): Promise<RequestContext> {
  return resolveCached(opts.surface);
}

/** Admin pages and actions: the staff context (staff cookie only). */
export async function getStaffContext(): Promise<RequestContext> {
  return resolveCached("admin");
}

/**
 * The guest ORDER_ACCESS scope of this request, if the customer cookie holds a guest session
 * (opened from an emailed order link, §10.2). Commerce uses it to allow reading that one order.
 */
export async function getGuestOrderAccess(): Promise<{ sessionId: string; orderId: string } | null> {
  const token = await readSessionCookie("CUSTOMER");
  if (!token) return null;
  const session = await findLiveSession(token, "CUSTOMER");
  if (!session || session.userId || !session.orderAccessOrderId) return null;
  return { sessionId: session.id, orderId: session.orderAccessOrderId };
}
