/**
 * State returned by every admin Server Action (src/server/actions/admin.ts and the per-module files
 * under src/server/actions/admin/). Compatible with `useActionState`. Shape follows the shared
 * FormState contract, plus `code` so the UI can react to STEP_UP_REQUIRED inline (§10.4) and
 * `result` for data the screen shows after success.
 */
export type AdminErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "STEP_UP_REQUIRED"
  | "APPROVAL_REQUIRED"
  | "INTERNAL";

export interface AdminFormState<R = unknown> {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[]>;
  code?: AdminErrorCode;
  result?: R;
  /** Submission counter; lets client effects tell two identical results apart. */
  seq?: number;
}

export type AdminAction<R = unknown> = (prev: AdminFormState<R>, formData: FormData) => Promise<AdminFormState<R>>;

export const ADMIN_IDLE: AdminFormState<never> = { status: "idle" };
