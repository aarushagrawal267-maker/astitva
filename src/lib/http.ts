/**
 * HTTP helpers for the `/api/v1` JSON API (spec §9.1). Isomorphic: Web
 * `fetch`, `Request` and `Response` only.
 *
 * Client side: `apiFetch` / `apiFetchPage` call the API, unwrap `{ data }`,
 * optionally validate with a Zod schema, and throw `ApiError` carrying the
 * RFC 9457 problem (`code` is stable; branch on it, never on wording).
 *
 * Server side (route handlers): `dataResponse`, `problemResponse` and
 * `readJsonBody` build the same envelopes, so every handler answers alike.
 */
import { z } from "zod";
import { type ProblemFieldError, problemErrorsFromZod } from "./zod-helpers";

export const API_BASE_PATH = "/api/v1";
export const PROBLEM_CONTENT_TYPE = "application/problem+json";
export const JSON_CONTENT_TYPE = "application/json";
/** §9.1: JSON bodies are capped at 64 KB, webhook bodies at 1 MB. */
export const MAX_JSON_BODY_BYTES = 64 * 1024;
export const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

/** Stable problem codes and their HTTP status (§9.1). */
export const API_ERROR_STATUS = {
  VALIDATION_FAILED: 422,
  IDEMPOTENCY_KEY_REUSED: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  STEP_UP_REQUIRED: 403,
  MAKER_CHECKER_VIOLATION: 403,
  NOT_FOUND: 404,
  VERSION_CONFLICT: 409,
  INVALID_STATE_TRANSITION: 409,
  EDITION_UNAVAILABLE: 409,
  PRICE_CHANGED: 409,
  IDEMPOTENCY_IN_PROGRESS: 409,
  HOLD_EXTENSION_LIMIT: 409,
  MEDIA3D_PUBLISH_GATE_FAILED: 409,
  PLACEMENT_RULE_VIOLATION: 409,
  ANCHOR_IN_USE: 409,
  PROCESSING_NOT_COMPLETE: 409,
  PAYLOAD_TOO_LARGE: 413,
  ASSET_OVER_BUDGET: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  PROVIDER_UNAVAILABLE: 502,
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_STATUS;

/** Client-only codes for failures that never reached a problem response. */
export type ClientErrorCode = "NETWORK_ERROR" | "TIMEOUT" | "ABORTED" | "HTTP_ERROR" | "INVALID_RESPONSE";

export type ProblemDetails = {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  requestId?: string;
  errors?: ProblemFieldError[];
  /** Seconds from Retry-After on RATE_LIMITED. */
  retryAfterSeconds?: number;
  [extension: string]: unknown;
};

export const problemDetailsSchema = z.looseObject({
  type: z.string().default("about:blank"),
  title: z.string().default(""),
  status: z.int(),
  code: z.string().min(1),
  detail: z.string().optional(),
  requestId: z.string().optional(),
  errors: z.array(z.object({ field: z.string(), code: z.string(), message: z.string() })).optional(),
});

/** "EDITION_UNAVAILABLE" → "Edition unavailable". */
export function titleFromCode(code: string): string {
  const words = code.toLowerCase().split("_").filter(Boolean).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "EDITION_UNAVAILABLE" → "/problems/edition-unavailable" (relative URI reference, RFC 9457 §3.1.1). */
export function problemTypeFor(code: string, base = "/problems/"): string {
  return `${base}${code.toLowerCase().replace(/_/g, "-")}`;
}

/** An API failure. `status` is 0 for failures without an HTTP response. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | ClientErrorCode | (string & Record<never, never>);
  readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails, options?: { cause?: unknown }) {
    super(problem.detail ?? problem.title, options);
    this.name = "ApiError";
    this.status = problem.status;
    this.code = problem.code;
    this.problem = problem;
  }

  /** Field errors as `{ field: messages[] }` for form display. */
  get fieldErrors(): Record<string, string[]> {
    const result: Record<string, string[]> = {};
    for (const error of this.problem.errors ?? []) (result[error.field] ??= []).push(error.message);
    return result;
  }
}

export function isApiError(value: unknown, code?: string): value is ApiError {
  return value instanceof ApiError && (code === undefined || value.code === code);
}

/** Parses Retry-After (delta seconds or HTTP date) into whole seconds, or undefined. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const text = value.trim();
  if (/^\d+$/.test(text)) return Number(text);
  const at = Date.parse(text);
  return Number.isNaN(at) ? undefined : Math.max(0, Math.ceil((at - now) / 1000));
}

/**
 * JSON.stringify that writes BigInt values as numbers when they are safe
 * integers (minor amounts read from `bigint` columns) and throws otherwise.
 */
export function stringifyJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (typeof item !== "bigint") return item;
    if (item > BigInt(Number.MAX_SAFE_INTEGER) || item < BigInt(Number.MIN_SAFE_INTEGER)) {
      throw new RangeError(`BigInt ${item} is outside the safe integer range for JSON`);
    }
    return Number(item);
  });
}

// ---------------------------------------------------------------------------
// URLs and idempotency
// ---------------------------------------------------------------------------

export type QueryValue =
  string | number | boolean | null | undefined | readonly (string | number | boolean)[];

/** Appends query parameters; null/undefined are skipped, arrays repeat the key. Keeps any existing query. */
export function buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) params.append(key, String(item));
  }
  const text = params.toString();
  if (text === "") return path;
  const hashIndex = path.indexOf("#");
  const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  return `${base}${base.includes("?") ? "&" : "?"}${text}${hash}`;
}

/** Resolves an API path: "/cart" → "/api/v1/cart"; absolute URLs and "/api/…" paths pass through. */
export function apiPath(path: string): string {
  if (/^https?:\/\//i.test(path) || path.startsWith("/api/")) return path;
  return `${API_BASE_PATH}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** A fresh Idempotency-Key (UUID v4, §9.1). Reuse the same key when retrying the same request. */
export function newIdempotencyKey(): string {
  return globalThis.crypto.randomUUID();
}

// ---------------------------------------------------------------------------
// Client fetch
// ---------------------------------------------------------------------------

export type ApiFetchOptions<T> = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Readonly<Record<string, QueryValue>>;
  /** Serialised as JSON (BigInt-safe). */
  body?: unknown;
  headers?: HeadersInit;
  /** Sent as `Idempotency-Key`. Pass the same key on retries of one logical request. */
  idempotencyKey?: string;
  /** Validates `data`; a mismatch throws ApiError INVALID_RESPONSE. */
  schema?: z.ZodType<T>;
  signal?: AbortSignal;
  /** Abort after this many milliseconds (ApiError TIMEOUT). */
  timeoutMs?: number;
  credentials?: RequestCredentials;
  /** Injected fetch (tests, server-to-server). Defaults to global fetch. */
  fetch?: typeof fetch;
};

type Envelope = { data: unknown; nextCursor?: unknown };

function clientProblem(code: ClientErrorCode, status: number, detail: string): ProblemDetails {
  return { type: "about:blank", title: titleFromCode(code), status, code, detail };
}

async function readProblem(response: Response): Promise<ProblemDetails> {
  const fallback = clientProblem(
    "HTTP_ERROR",
    response.status,
    `Request failed with status ${response.status}`,
  );
  let parsed: ProblemDetails = fallback;
  try {
    const result = problemDetailsSchema.safeParse(await response.json());
    if (result.success) parsed = result.data as ProblemDetails;
  } catch {
    // Non-JSON error body: keep the generic problem.
  }
  const retryAfterSeconds = parseRetryAfter(response.headers.get("Retry-After"));
  return retryAfterSeconds === undefined ? parsed : { ...parsed, retryAfterSeconds };
}

async function request<T>(path: string, options: ApiFetchOptions<T>): Promise<Envelope | undefined> {
  const { method = options.body === undefined ? "GET" : "POST", timeoutMs } = options;
  const headers = new Headers(options.headers);
  headers.set("Accept", `${JSON_CONTENT_TYPE}, ${PROBLEM_CONTENT_TYPE}`);
  if (options.body !== undefined) headers.set("Content-Type", JSON_CONTENT_TYPE);
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);

  const signals: AbortSignal[] = [];
  if (options.signal) signals.push(options.signal);
  if (timeoutMs !== undefined) signals.push(AbortSignal.timeout(timeoutMs));
  const init: RequestInit = { method, headers, credentials: options.credentials ?? "same-origin" };
  if (options.body !== undefined) init.body = stringifyJson(options.body);
  if (signals.length > 0)
    init.signal = signals.length === 1 ? (signals[0] as AbortSignal) : AbortSignal.any(signals);

  const doFetch = options.fetch ?? globalThis.fetch;
  let response: Response;
  try {
    response = await doFetch(apiPath(buildUrl(path, options.query)), init);
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError")
      throw new ApiError(clientProblem("TIMEOUT", 0, `No response within ${timeoutMs} ms`), { cause: error });
    if (name === "AbortError")
      throw new ApiError(clientProblem("ABORTED", 0, "The request was cancelled"), { cause: error });
    throw new ApiError(clientProblem("NETWORK_ERROR", 0, "The network request failed"), { cause: error });
  }

  if (!response.ok) throw new ApiError(await readProblem(response));
  if (response.status === 204 || response.status === 205) return undefined;
  const text = await response.text();
  if (text.trim() === "") return undefined;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new ApiError(
      clientProblem("INVALID_RESPONSE", response.status, "The response was not valid JSON"),
      { cause: error },
    );
  }
  if (typeof json !== "object" || json === null || !("data" in json)) {
    throw new ApiError(
      clientProblem("INVALID_RESPONSE", response.status, "The response has no data envelope"),
    );
  }
  return json as Envelope;
}

function validate<T>(value: unknown, schema: z.ZodType<T> | undefined, status: number): T {
  if (!schema) return value as T;
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const problem = clientProblem("INVALID_RESPONSE", status, "The response did not match the expected shape");
  throw new ApiError({ ...problem, errors: problemErrorsFromZod(result.error) }, { cause: result.error });
}

/**
 * Calls the JSON API and returns `data` (undefined for 204). Throws ApiError
 * for problem responses (with `code`), network failures, timeouts and
 * responses that fail `schema`.
 */
export async function apiFetch<T = unknown>(path: string, options: ApiFetchOptions<T> = {}): Promise<T> {
  const envelope = await request(path, options);
  return validate(envelope?.data, options.schema, 200);
}

/** For list endpoints: `{ data: T[], nextCursor }` → `{ items, nextCursor }` (null at the end). */
export async function apiFetchPage<T = unknown>(
  path: string,
  options: Omit<ApiFetchOptions<T>, "schema"> & { itemSchema?: z.ZodType<T> } = {},
): Promise<{ items: T[]; nextCursor: string | null }> {
  const { itemSchema, ...rest } = options;
  const envelope = await request(path, rest);
  const items = validate(
    envelope?.data ?? [],
    itemSchema ? z.array(itemSchema) : z.array(z.unknown()),
    200,
  ) as T[];
  const cursor = envelope?.nextCursor;
  return { items, nextCursor: typeof cursor === "string" && cursor.length > 0 ? cursor : null };
}

// ---------------------------------------------------------------------------
// Server responses
// ---------------------------------------------------------------------------

export type DataResponseInit = { status?: number; headers?: HeadersInit; nextCursor?: string | null };

/** `{ "data": … }` (plus `nextCursor` for lists) as application/json. */
export function dataResponse(data: unknown, init: DataResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", JSON_CONTENT_TYPE);
  const body: Envelope = init.nextCursor === undefined ? { data } : { data, nextCursor: init.nextCursor };
  return new Response(stringifyJson(body), { status: init.status ?? 200, headers });
}

export type ProblemInput = {
  code: ApiErrorCode | (string & Record<never, never>);
  /** Required for codes outside API_ERROR_STATUS. */
  status?: number;
  title?: string;
  detail?: string;
  requestId?: string;
  errors?: ProblemFieldError[];
  /** Adds a Retry-After header (RATE_LIMITED). */
  retryAfterSeconds?: number;
  headers?: HeadersInit;
  /** Base for the `type` URI; default "/problems/". */
  typeBase?: string;
  /** Extra problem members (e.g. `rule` for PLACEMENT_RULE_VIOLATION). */
  extensions?: Record<string, unknown>;
};

/** Builds the problem object (without a Response). */
export function buildProblem(input: ProblemInput): ProblemDetails {
  const known = (API_ERROR_STATUS as Record<string, number>)[input.code];
  const status = input.status ?? known;
  if (status === undefined) throw new RangeError(`Problem code ${input.code} needs an explicit status`);
  const problem: ProblemDetails = {
    ...input.extensions,
    type: problemTypeFor(input.code, input.typeBase),
    title: input.title ?? titleFromCode(input.code),
    status,
    code: input.code,
  };
  if (input.detail !== undefined) problem.detail = input.detail;
  if (input.requestId !== undefined) problem.requestId = input.requestId;
  if (input.errors !== undefined && input.errors.length > 0) problem.errors = input.errors;
  return problem;
}

/** RFC 9457 `application/problem+json` response. */
export function problemResponse(input: ProblemInput): Response {
  const problem = buildProblem(input);
  const headers = new Headers(input.headers);
  headers.set("Content-Type", PROBLEM_CONTENT_TYPE);
  if (input.requestId !== undefined) headers.set("X-Request-Id", input.requestId);
  if (input.retryAfterSeconds !== undefined)
    headers.set("Retry-After", String(Math.max(0, Math.ceil(input.retryAfterSeconds))));
  return new Response(stringifyJson(problem), { status: problem.status, headers });
}

/**
 * Reads a request body as UTF-8 text, stopping as soon as it exceeds
 * `maxBytes` (returns null then), so an oversized or chunked body is never
 * buffered whole. Webhook handlers use it with MAX_WEBHOOK_BODY_BYTES to get
 * the raw body for signature verification.
 */
export async function readBodyText(req: Request, maxBytes: number): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export type JsonBodyResult<T> = { ok: true; data: T } | { ok: false; response: Response };

/**
 * Reads and validates a JSON request body for a route handler: enforces the
 * size cap (413 PAYLOAD_TOO_LARGE), the content type (415), JSON syntax and
 * the schema (422 VALIDATION_FAILED with `errors[]`). Use strict schemas so
 * unknown keys are rejected (§9.1).
 */
export async function readJsonBody<T extends z.ZodType>(
  req: Request,
  schema: T,
  options: { maxBytes?: number; requestId?: string } = {},
): Promise<JsonBodyResult<z.output<T>>> {
  const { maxBytes = MAX_JSON_BODY_BYTES, requestId } = options;
  const extra = requestId === undefined ? {} : { requestId };
  const contentType = req.headers.get("Content-Type") ?? "";
  if (!/^application\/([\w.+-]+\+)?json\b/i.test(contentType)) {
    return {
      ok: false,
      response: problemResponse({
        code: "UNSUPPORTED_MEDIA_TYPE",
        detail: "Send application/json",
        ...extra,
      }),
    };
  }
  const declared = Number(req.headers.get("Content-Length") ?? "0");
  const tooLarge = (): JsonBodyResult<z.output<T>> => ({
    ok: false,
    response: problemResponse({
      code: "PAYLOAD_TOO_LARGE",
      detail: `The body exceeds ${maxBytes} bytes`,
      ...extra,
    }),
  });
  if (declared > maxBytes) return tooLarge();
  const text = await readBodyText(req, maxBytes);
  if (text === null) return tooLarge();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return {
      ok: false,
      response: problemResponse({
        code: "VALIDATION_FAILED",
        detail: "The body is not valid JSON",
        ...extra,
      }),
    };
  }
  const result = schema.safeParse(json);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    response: problemResponse({
      code: "VALIDATION_FAILED",
      detail: "Some fields need attention",
      errors: problemErrorsFromZod(result.error),
      ...extra,
    }),
  };
}
