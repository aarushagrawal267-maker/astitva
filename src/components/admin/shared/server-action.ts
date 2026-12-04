import "server-only";
import type { z } from "zod";
import type { RequestContext } from "@/server/core/context";
import { fieldErrorMap, toAppError } from "@/server/core/errors";
import { logger } from "@/server/core/logger";
import { getStaffContext, requirePermission, requireStaff, requireStepUp, type Permission } from "@/server/modules/identity";
import type { AdminErrorCode, AdminFormState } from "./form-state";

/**
 * The skeleton every admin Server Action uses (src/server/actions/admin.ts and the module files
 * under src/server/actions/admin/): resolve the staff context from the staff cookie, check the
 * permission (and step-up), run the body, and turn errors into an AdminFormState. Not a Server
 * Action itself (this file has no "use server"), so it can never be called from the browser.
 */

const ADMIN_CODES: ReadonlySet<string> = new Set<AdminErrorCode>([
  "VALIDATION",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "STEP_UP_REQUIRED",
  "APPROVAL_REQUIRED",
  "INTERNAL",
]);

/** Map the specific §7.14 codes onto the form-level ones. */
function adminCode(code: string): AdminErrorCode {
  if (ADMIN_CODES.has(code)) return code as AdminErrorCode;
  if (code === "VERSION_CONFLICT" || code === "INVALID_STATE_TRANSITION" || code === "EDITION_UNAVAILABLE") return "CONFLICT";
  if (code === "MAKER_CHECKER_VIOLATION") return "FORBIDDEN";
  if (code === "PAYLOAD_TOO_LARGE" || code === "UNSUPPORTED_MEDIA_TYPE" || code === "ASSET_OVER_BUDGET") return "VALIDATION";
  return "INTERNAL";
}

/** Any thrown error as a form state; unknown errors are logged and never described (§7.14). */
export function actionFailure<R>(error: unknown, ctx: RequestContext | null): AdminFormState<R> {
  const appError = toAppError(error);
  if (appError.code === "INTERNAL" || adminCode(appError.code) === "INTERNAL") {
    logger.error({ err: error, requestId: ctx?.requestId }, "admin action failed");
    return { status: "error", code: "INTERNAL", message: "Something went wrong. The error has been logged; try again." };
  }
  return {
    status: "error",
    code: adminCode(appError.code),
    message: appError.message,
    ...(appError.fieldErrors?.length ? { fieldErrors: fieldErrorMap(appError) } : {}),
  };
}

/** A Zod failure as a form state with per-field messages. */
export function validationFailure<R>(error: z.ZodError, message = "Some fields need attention."): AdminFormState<R> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) (fieldErrors[issue.path.map(String).join(".") || "_"] ??= []).push(issue.message);
  return { status: "error", code: "VALIDATION", message, fieldErrors };
}

export interface AdminGuard {
  permission: Permission;
  /** §10.4 step-up: a TOTP within the last 5 minutes. */
  stepUp?: boolean;
}

/**
 * Resolve the staff context, enforce the guard, run the body. `requirePermission` records an
 * `access.denied` audit entry on refusal; the body's module call records the write's audit entry.
 */
export async function runAdminAction<R>(guard: AdminGuard, body: (ctx: RequestContext) => Promise<AdminFormState<R>>): Promise<AdminFormState<R>> {
  let ctx: RequestContext | null = null;
  try {
    ctx = await getStaffContext();
    requireStaff(ctx);
    requirePermission(ctx, guard.permission);
    if (guard.stepUp) requireStepUp(ctx);
    return await body(ctx);
  } catch (error) {
    return actionFailure<R>(error, ctx);
  }
}

/** A trimmed string field from FormData ("" when absent). */
export function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}
