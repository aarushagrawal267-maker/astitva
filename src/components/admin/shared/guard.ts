import "server-only";
import { redirect } from "next/navigation";
import type { Actor, RequestContext } from "@/server/core/context";
import { isAppError } from "@/server/core/errors";
import { authorize, getStaffContext, type Permission } from "@/server/modules/identity";

/**
 * Page-level guards for the admin console (§6.1, §10.4). Every admin page and every admin data
 * call resolves the staff context itself; the layout check is a convenience, never the only one.
 */

export type StaffActor = Extract<Actor, { kind: "staff" }>;
export type StaffContext = RequestContext & { actor: StaffActor };

export function isStaffContext(ctx: RequestContext): ctx is StaffContext {
  return ctx.actor.kind === "staff";
}

/**
 * The current staff context, or a redirect to /admin/login. A staff actor exists only after the
 * password and TOTP steps both succeeded (identity resolves pending sessions as anonymous).
 */
export async function requireStaffContext(): Promise<StaffContext> {
  const ctx = await getStaffContext();
  if (!isStaffContext(ctx)) redirect("/admin/login");
  return ctx;
}

/**
 * Checks a permission for a page render. Returns false (instead of throwing) when refused, so the
 * page can render <AdminForbidden />. The identity module records the refusal as `access.denied`.
 */
export async function checkPagePermission(ctx: StaffContext, permission: Permission): Promise<boolean> {
  try {
    // `authorize` waits until the access.denied entry is committed before throwing.
    await authorize(ctx, permission);
    return true;
  } catch (error) {
    if (isAppError(error) && error.code === "FORBIDDEN") return false;
    throw error;
  }
}

/** Non-auditing check for optional UI (buttons, panels). The server action still enforces. */
export function hasPermission(ctx: StaffContext, permission: Permission): boolean {
  return ctx.actor.permissions.has(permission);
}
