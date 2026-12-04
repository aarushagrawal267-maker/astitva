import "server-only";
import { ZodError } from "zod";

/**
 * Typed domain errors with stable codes (§7.14) and their RFC 9457 problem+json mapping (§9.1).
 *
 * The first nine codes are the cross-agent contract. The rest are the stable §7.14 / §9.1 codes
 * that domain modules throw for specific situations; they map to the HTTP status §9.1 lists.
 * Clients branch on the wire `code` (see `wireCode`), never on wording.
 */
export const APP_ERROR_STATUS = {
  VALIDATION: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  STEP_UP_REQUIRED: 403,
  APPROVAL_REQUIRED: 403,
  INTERNAL: 500,
  // §7.14 / §9.1 specific codes
  MAKER_CHECKER_VIOLATION: 403,
  INVALID_STATE_TRANSITION: 409,
  VERSION_CONFLICT: 409,
  EDITION_UNAVAILABLE: 409,
  PRICE_CHANGED: 409,
  IDEMPOTENCY_IN_PROGRESS: 409,
  IDEMPOTENCY_KEY_REUSED: 422,
  HOLD_EXTENSION_LIMIT: 409,
  MEDIA3D_PUBLISH_GATE_FAILED: 409,
  PLACEMENT_RULE_VIOLATION: 409,
  ANCHOR_IN_USE: 409,
  PROCESSING_NOT_COMPLETE: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  ASSET_OVER_BUDGET: 413,
  PROVIDER_UNAVAILABLE: 502,
} as const satisfies Record<string, number>;

export type AppErrorCode = keyof typeof APP_ERROR_STATUS;

/** A field-level validation error (problem+json `errors[]`, §9.1). */
export type FieldError = { field: string; code: string; message: string };

const TITLES: Record<AppErrorCode, string> = {
  VALIDATION: "Validation failed",
  UNAUTHENTICATED: "Sign-in required",
  FORBIDDEN: "Not allowed",
  NOT_FOUND: "Not found",
  CONFLICT: "Conflict",
  RATE_LIMITED: "Too many requests",
  STEP_UP_REQUIRED: "Confirmation required",
  APPROVAL_REQUIRED: "Approval required",
  INTERNAL: "Something went wrong",
  MAKER_CHECKER_VIOLATION: "A second person must approve",
  INVALID_STATE_TRANSITION: "Invalid state transition",
  VERSION_CONFLICT: "Changed by someone else",
  EDITION_UNAVAILABLE: "Edition unavailable",
  PRICE_CHANGED: "Price changed",
  IDEMPOTENCY_IN_PROGRESS: "Request in progress",
  IDEMPOTENCY_KEY_REUSED: "Idempotency key reused",
  HOLD_EXTENSION_LIMIT: "Hold cannot be extended",
  MEDIA3D_PUBLISH_GATE_FAILED: "Publish checks failed",
  PLACEMENT_RULE_VIOLATION: "Placement rule violated",
  ANCHOR_IN_USE: "Anchor in use",
  PROCESSING_NOT_COMPLETE: "Processing not complete",
  PAYLOAD_TOO_LARGE: "Payload too large",
  UNSUPPORTED_MEDIA_TYPE: "Unsupported media type",
  ASSET_OVER_BUDGET: "Asset over budget",
  PROVIDER_UNAVAILABLE: "Provider unavailable",
};

/** Codes whose wire name differs from the internal name (§9.1 uses VALIDATION_FAILED). */
const WIRE_CODES: Partial<Record<AppErrorCode, string>> = { VALIDATION: "VALIDATION_FAILED" };

export function wireCode(code: AppErrorCode): string {
  return WIRE_CODES[code] ?? code;
}

export type AppErrorOptions = {
  details?: unknown;
  /** Field errors for VALIDATION (problem+json `errors[]`). */
  fieldErrors?: FieldError[];
  /** Seconds, for RATE_LIMITED (`Retry-After`). */
  retryAfterSeconds?: number;
  cause?: unknown;
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;
  readonly details?: unknown;
  readonly fieldErrors?: FieldError[];
  readonly retryAfterSeconds?: number;

  constructor(code: AppErrorCode, message?: string, options: AppErrorOptions = {}) {
    super(message ?? TITLES[code], options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "AppError";
    this.code = code;
    this.status = APP_ERROR_STATUS[code];
    if (options.details !== undefined) this.details = options.details;
    if (options.fieldErrors !== undefined) this.fieldErrors = options.fieldErrors;
    if (options.retryAfterSeconds !== undefined) this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Convert a ZodError into an AppError VALIDATION with field errors. */
export function fromZodError(error: ZodError, message = "Some fields need attention."): AppError {
  const fieldErrors: FieldError[] = error.issues.map((issue) => ({
    field: issue.path.map(String).join(".") || "_",
    code: issue.code.toUpperCase(),
    message: issue.message,
  }));
  return new AppError("VALIDATION", message, { fieldErrors });
}

/** Normalise anything thrown into an AppError (unknown errors become INTERNAL with no detail). */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) return fromZodError(error);
  return new AppError("INTERNAL", undefined, { cause: error });
}

/** `{ field: [messages] }`, the shape Server Actions return (FormState.fieldErrors). */
export function fieldErrorMap(error: AppError): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const fe of error.fieldErrors ?? []) (map[fe.field] ??= []).push(fe.message);
  return map;
}

export type ProblemDetails = {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  requestId?: string;
  errors?: FieldError[];
};

const PROBLEM_BASE = "https://astitva.example/problems/";

/**
 * RFC 9457 body for an error (§9.1). Unknown errors return only the request ID: the detail goes
 * to the logs and Sentry, never to the client (§7.14).
 */
export function toProblem(error: unknown, requestId?: string): ProblemDetails {
  const appError = toAppError(error);
  const code = wireCode(appError.code);
  const problem: ProblemDetails = {
    type: PROBLEM_BASE + code.toLowerCase().replaceAll("_", "-"),
    title: TITLES[appError.code],
    status: appError.status,
    code,
  };
  if (appError.code !== "INTERNAL") problem.detail = appError.message;
  if (requestId !== undefined) problem.requestId = requestId;
  if (appError.fieldErrors?.length) problem.errors = appError.fieldErrors;
  return problem;
}

/** A `Response` carrying problem+json (Route Handlers). */
export function problemResponse(error: unknown, requestId?: string): Response {
  const appError = toAppError(error);
  const headers = new Headers({ "content-type": "application/problem+json", "cache-control": "no-store" });
  if (requestId) headers.set("x-request-id", requestId);
  if (appError.code === "RATE_LIMITED" && appError.retryAfterSeconds !== undefined) {
    headers.set("retry-after", String(Math.max(1, Math.ceil(appError.retryAfterSeconds))));
  }
  return new Response(JSON.stringify(toProblem(appError, requestId)), { status: appError.status, headers });
}
