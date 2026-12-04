import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  API_BASE_PATH,
  API_ERROR_STATUS,
  ApiError,
  MAX_JSON_BODY_BYTES,
  apiFetch,
  apiFetchPage,
  apiPath,
  buildProblem,
  buildUrl,
  dataResponse,
  isApiError,
  newIdempotencyKey,
  parseRetryAfter,
  problemResponse,
  problemTypeFor,
  readBodyText,
  readJsonBody,
  stringifyJson,
  titleFromCode,
} from "./http";

type FetchCall = { url: string; init: RequestInit };

function mockFetch(respond: (call: FetchCall) => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init: init ?? {} };
    calls.push(call);
    return respond(call);
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected an ApiError");
}

describe("small helpers", () => {
  it("titles and types from codes", () => {
    expect(titleFromCode("EDITION_UNAVAILABLE")).toBe("Edition unavailable");
    expect(titleFromCode("")).toBe("");
    expect(problemTypeFor("EDITION_UNAVAILABLE")).toBe("/problems/edition-unavailable");
    expect(problemTypeFor("NOT_FOUND", "https://example.invalid/p/")).toBe(
      "https://example.invalid/p/not-found",
    );
  });

  it("maps §9.1 statuses", () => {
    expect(API_ERROR_STATUS.VALIDATION_FAILED).toBe(422);
    expect(API_ERROR_STATUS.PRICE_CHANGED).toBe(409);
    expect(API_ERROR_STATUS.RATE_LIMITED).toBe(429);
    expect(API_ERROR_STATUS.PROVIDER_UNAVAILABLE).toBe(502);
  });

  it("parses Retry-After", () => {
    const now = Date.parse("2026-12-04T13:00:00Z");
    expect(parseRetryAfter("30")).toBe(30);
    expect(parseRetryAfter("Fri, 04 Dec 2026 13:00:10 GMT", now)).toBe(10);
    expect(parseRetryAfter("Fri, 04 Dec 2026 12:00:00 GMT", now)).toBe(0);
    expect(parseRetryAfter("soon")).toBeUndefined();
    expect(parseRetryAfter(" ")).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
  });

  it("stringifies BigInt safely", () => {
    expect(stringifyJson({ amountMinor: 1250000n, currency: "INR" })).toBe(
      '{"amountMinor":1250000,"currency":"INR"}',
    );
    expect(() => stringifyJson({ big: 2n ** 60n })).toThrow(RangeError);
    expect(() => stringifyJson({ big: -(2n ** 60n) })).toThrow(RangeError);
  });

  it("builds URLs", () => {
    expect(buildUrl("/search")).toBe("/search");
    expect(
      buildUrl("/search", { q: "dhokra bell", limit: 20, demo: false, none: null, skip: undefined }),
    ).toBe("/search?q=dhokra+bell&limit=20&demo=false");
    expect(buildUrl("/search", { craft: ["dhokra", "bidri"] })).toBe("/search?craft=dhokra&craft=bidri");
    expect(buildUrl("/search?x=1#top", { y: 2 })).toBe("/search?x=1&y=2#top");
    expect(buildUrl("/search", { none: null })).toBe("/search");
    expect(apiPath("/cart")).toBe(`${API_BASE_PATH}/cart`);
    expect(apiPath("cart")).toBe(`${API_BASE_PATH}/cart`);
    expect(apiPath("/api/webhooks/test")).toBe("/api/webhooks/test");
    expect(apiPath("https://example.invalid/x")).toBe("https://example.invalid/x");
  });

  it("idempotency keys are UUIDs", () => {
    const key = newIdempotencyKey();
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(newIdempotencyKey()).not.toBe(key);
  });
});

describe("apiFetch", () => {
  it("GETs, unwraps data and validates", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { count: 2 } }));
    const data = await apiFetch("/cart/summary", {
      fetch,
      query: { currency: "INR" },
      schema: z.object({ count: z.int() }),
    });
    expect(data).toEqual({ count: 2 });
    expect(calls[0]?.url).toBe("/api/v1/cart/summary?currency=INR");
    expect(calls[0]?.init.method).toBe("GET");
    expect(calls[0]?.init.credentials).toBe("same-origin");
    const headers = new Headers(calls[0]?.init.headers);
    expect(headers.get("Accept")).toContain("application/problem+json");
    expect(headers.get("Content-Type")).toBeNull();
    expect(calls[0]?.init.signal).toBeUndefined();
  });

  it("POSTs JSON with an idempotency key", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { orderNumber: "AST-7K2M9QXD" } }, 201));
    const data = await apiFetch<{ orderNumber: string }>("/checkout", {
      fetch,
      body: { expectedTotal: { amountMinor: 1250000n, currency: "INR" } },
      idempotencyKey: "key-1",
      headers: { "X-Extra": "1" },
      credentials: "include",
    });
    expect(data.orderNumber).toBe("AST-7K2M9QXD");
    const init = calls[0]?.init as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"expectedTotal":{"amountMinor":1250000,"currency":"INR"}}');
    expect(init.credentials).toBe("include");
    const headers = new Headers(init.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Idempotency-Key")).toBe("key-1");
    expect(headers.get("X-Extra")).toBe("1");
  });

  it("returns undefined for 204 and empty bodies; honours explicit methods", async () => {
    const noContent = mockFetch(() => new Response(null, { status: 204 }));
    await expect(
      apiFetch("/wishlist/1", { fetch: noContent.fetch, method: "DELETE" }),
    ).resolves.toBeUndefined();
    expect(noContent.calls[0]?.init.method).toBe("DELETE");
    const empty = mockFetch(() => new Response("", { status: 200 }));
    await expect(apiFetch("/x", { fetch: empty.fetch })).resolves.toBeUndefined();
  });

  it("throws ApiError with the problem for error responses", async () => {
    const { fetch } = mockFetch(() =>
      json(
        {
          type: "/problems/price-changed",
          title: "Price changed",
          status: 409,
          code: "PRICE_CHANGED",
          detail: "The total changed",
          requestId: "req_1",
          errors: [{ field: "expectedTotal", code: "STALE", message: "Refresh the bag" }],
          newTotal: 5,
        },
        409,
        { "Content-Type": "application/problem+json" },
      ),
    );
    const error = await caught(apiFetch("/checkout", { fetch, body: {} }));
    expect(error.status).toBe(409);
    expect(error.code).toBe("PRICE_CHANGED");
    expect(error.message).toBe("The total changed");
    expect(error.problem["newTotal"]).toBe(5);
    expect(error.fieldErrors).toEqual({ expectedTotal: ["Refresh the bag"] });
    expect(isApiError(error)).toBe(true);
    expect(isApiError(error, "PRICE_CHANGED")).toBe(true);
    expect(isApiError(error, "NOT_FOUND")).toBe(false);
    expect(isApiError(new Error("x"))).toBe(false);
  });

  it("captures Retry-After and falls back for non-problem bodies", async () => {
    const limited = mockFetch(() =>
      json({ status: 429, code: "RATE_LIMITED" }, 429, { "Retry-After": "12" }),
    );
    const error = await caught(apiFetch("/track", { fetch: limited.fetch, body: {} }));
    expect(error.code).toBe("RATE_LIMITED");
    expect(error.problem.retryAfterSeconds).toBe(12);
    expect(error.problem.title).toBe("");
    expect(error.fieldErrors).toEqual({});

    const html = mockFetch(() => new Response("<h1>Bad gateway</h1>", { status: 502 }));
    const fallback = await caught(apiFetch("/x", { fetch: html.fetch }));
    expect(fallback.code).toBe("HTTP_ERROR");
    expect(fallback.status).toBe(502);

    const wrongShape = mockFetch(() => json({ message: "nope" }, 500));
    expect((await caught(apiFetch("/x", { fetch: wrongShape.fetch }))).code).toBe("HTTP_ERROR");
  });

  it("reports network failures, aborts and timeouts", async () => {
    const network = mockFetch(() => Promise.reject(new TypeError("fetch failed")));
    expect((await caught(apiFetch("/x", { fetch: network.fetch }))).code).toBe("NETWORK_ERROR");
    const nonError = mockFetch(() => Promise.reject("boom"));
    expect((await caught(apiFetch("/x", { fetch: nonError.fetch }))).code).toBe("NETWORK_ERROR");

    const controller = new AbortController();
    const hanging = mockFetch(
      ({ init }) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    const aborted = apiFetch("/x", { fetch: hanging.fetch, signal: controller.signal });
    controller.abort();
    const abortError = await caught(aborted);
    expect(abortError.code).toBe("ABORTED");
    expect(abortError.status).toBe(0);

    const timeout = await caught(apiFetch("/x", { fetch: hanging.fetch, timeoutMs: 5 }));
    expect(timeout.code).toBe("TIMEOUT");

    const both = await caught(
      apiFetch("/x", { fetch: hanging.fetch, timeoutMs: 5, signal: new AbortController().signal }),
    );
    expect(both.code).toBe("TIMEOUT");
  });

  it("rejects invalid JSON, missing envelopes and schema mismatches", async () => {
    const invalid = mockFetch(() => new Response("{nope", { status: 200 }));
    expect((await caught(apiFetch("/x", { fetch: invalid.fetch }))).code).toBe("INVALID_RESPONSE");
    const noEnvelope = mockFetch(() => json({ count: 1 }));
    expect((await caught(apiFetch("/x", { fetch: noEnvelope.fetch }))).code).toBe("INVALID_RESPONSE");
    const nullBody = mockFetch(() => json(null));
    expect((await caught(apiFetch("/x", { fetch: nullBody.fetch }))).code).toBe("INVALID_RESPONSE");
    const mismatch = mockFetch(() => json({ data: { count: "two" } }));
    const error = await caught(
      apiFetch("/x", { fetch: mismatch.fetch, schema: z.object({ count: z.int() }) }),
    );
    expect(error.code).toBe("INVALID_RESPONSE");
    expect(error.problem.errors?.[0]?.field).toBe("count");
  });

  it("uses global fetch by default", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ data: 1 }));
    try {
      await expect(apiFetch("/x")).resolves.toBe(1);
      expect(spy).toHaveBeenCalledOnce();
    } finally {
      spy.mockRestore();
    }
  });
});

describe("apiFetchPage", () => {
  it("returns items and the cursor", async () => {
    const { fetch } = mockFetch(() => json({ data: [{ id: "a" }, { id: "b" }], nextCursor: "c1" }));
    const page = await apiFetchPage("/journal", { fetch, itemSchema: z.object({ id: z.string() }) });
    expect(page).toEqual({ items: [{ id: "a" }, { id: "b" }], nextCursor: "c1" });
  });

  it("normalises the end of the list and empty responses", async () => {
    const end = mockFetch(() => json({ data: [1], nextCursor: null }));
    expect(await apiFetchPage("/x", { fetch: end.fetch })).toEqual({ items: [1], nextCursor: null });
    const blank = mockFetch(() => json({ data: [], nextCursor: "" }));
    expect(await apiFetchPage("/x", { fetch: blank.fetch })).toEqual({ items: [], nextCursor: null });
    const none = mockFetch(() => new Response(null, { status: 204 }));
    expect(await apiFetchPage("/x", { fetch: none.fetch })).toEqual({ items: [], nextCursor: null });
    const notArray = mockFetch(() => json({ data: { x: 1 } }));
    expect((await caught(apiFetchPage("/x", { fetch: notArray.fetch }))).code).toBe("INVALID_RESPONSE");
  });
});

describe("server responses", () => {
  it("dataResponse wraps data", async () => {
    const response = dataResponse({ total: { amountMinor: 5n, currency: "INR" } });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/json");
    expect(await response.json()).toEqual({ data: { total: { amountMinor: 5, currency: "INR" } } });

    const page = dataResponse([1, 2], {
      nextCursor: null,
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
    expect(page.status).toBe(201);
    expect(page.headers.get("Cache-Control")).toBe("no-store");
    expect(await page.json()).toEqual({ data: [1, 2], nextCursor: null });
  });

  it("problemResponse follows RFC 9457", async () => {
    const response = problemResponse({
      code: "RATE_LIMITED",
      detail: "Slow down",
      requestId: "req_9",
      retryAfterSeconds: 2.2,
      headers: { "Cache-Control": "no-store" },
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("Content-Type")).toBe("application/problem+json");
    expect(response.headers.get("Retry-After")).toBe("3");
    expect(response.headers.get("X-Request-Id")).toBe("req_9");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      type: "/problems/rate-limited",
      title: "Rate limited",
      status: 429,
      code: "RATE_LIMITED",
      detail: "Slow down",
      requestId: "req_9",
    });
  });

  it("buildProblem handles extensions, custom codes and empty errors", () => {
    expect(
      buildProblem({
        code: "PLACEMENT_RULE_VIOLATION",
        extensions: { rule: "SACRED_FIGURE_ANCHOR", status: 1 },
        errors: [],
      }),
    ).toEqual({
      rule: "SACRED_FIGURE_ANCHOR",
      type: "/problems/placement-rule-violation",
      title: "Placement rule violation",
      status: 409,
      code: "PLACEMENT_RULE_VIOLATION",
    });
    expect(
      buildProblem({ code: "TEAPOT", status: 418, title: "I am a teapot", typeBase: "about:" }).type,
    ).toBe("about:teapot");
    expect(() => buildProblem({ code: "TEAPOT" })).toThrow(/explicit status/);
    expect(
      buildProblem({ code: "VALIDATION_FAILED", errors: [{ field: "a", code: "X", message: "m" }] }).errors,
    ).toHaveLength(1);
  });
});

describe("readJsonBody", () => {
  const schema = z.strictObject({ email: z.string() });
  const post = (
    body: BodyInit | null,
    headers: Record<string, string> = { "Content-Type": "application/json" },
  ) => new Request("http://localhost/api/v1/track", { method: "POST", body, headers });

  it("accepts valid JSON", async () => {
    const result = await readJsonBody(post('{"email":"a@b.in"}'), schema);
    expect(result).toEqual({ ok: true, data: { email: "a@b.in" } });
    const vendor = await readJsonBody(
      post('{"email":"x"}', { "Content-Type": "application/merge-patch+json; charset=utf-8" }),
      schema,
    );
    expect(vendor.ok).toBe(true);
  });

  it("rejects wrong content type", async () => {
    const result = await readJsonBody(
      post("email=a", { "Content-Type": "application/x-www-form-urlencoded" }),
      schema,
      { requestId: "r1" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(415);
      expect((await result.response.json()).requestId).toBe("r1");
    }
    const textPlain = await readJsonBody(
      new Request("http://localhost/x", { method: "POST", body: "{}" }),
      schema,
    );
    expect(textPlain.ok).toBe(false);
    const missing = await readJsonBody(
      new Request("http://localhost/x", { method: "POST", body: new TextEncoder().encode("{}") }),
      schema,
    );
    expect(missing.ok ? 0 : missing.response.status).toBe(415);
  });

  it("rejects oversized bodies by header and by streamed size", async () => {
    const declared = await readJsonBody(
      post("{}", { "Content-Type": "application/json", "Content-Length": String(MAX_JSON_BODY_BYTES + 1) }),
      schema,
    );
    expect(declared.ok ? 0 : declared.response.status).toBe(413);
    const big = await readJsonBody(post(JSON.stringify({ email: "x".repeat(200) })), schema, {
      maxBytes: 100,
    });
    expect(big.ok ? 0 : big.response.status).toBe(413);
  });

  it("rejects malformed JSON and schema failures with errors[]", async () => {
    const malformed = await readJsonBody(post("{nope"), schema);
    expect(malformed.ok ? 0 : malformed.response.status).toBe(422);
    const invalid = await readJsonBody(post('{"email":1,"extra":true}'), schema);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      const problem = await invalid.response.json();
      expect(problem.code).toBe("VALIDATION_FAILED");
      expect(problem.errors.map((e: { field: string }) => e.field).sort()).toEqual(["", "email"]);
    }
  });

  it("readBodyText handles empty, chunked and capped bodies", async () => {
    expect(await readBodyText(new Request("http://localhost/x"), 10)).toBe("");
    const encoder = new TextEncoder();
    const chunked = (parts: string[]) =>
      new Request("http://localhost/x", {
        method: "POST",
        body: new ReadableStream({
          start(controller) {
            for (const part of parts) controller.enqueue(encoder.encode(part));
            controller.close();
          },
        }),
        duplex: "half",
      } as RequestInit);
    expect(await readBodyText(chunked(["ab", "cd", "é"]), 10)).toBe("abcdé");
    expect(await readBodyText(chunked(["abcdef", "ghijkl"]), 10)).toBeNull();
  });
});
