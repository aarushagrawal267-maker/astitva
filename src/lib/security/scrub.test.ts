import { describe, expect, it } from "vitest";
import { FILTERED, scrubBreadcrumb, scrubEvent, scrubText, scrubUrl, scrubValue } from "./scrub";
import { sentryOptions, tracesSampleRate } from "./sentry-options";

describe("scrubText", () => {
  it("removes emails, bearer tokens, JWTs, long secrets and phone numbers", () => {
    const out = scrubText(
      "user priya@example.com sent Bearer abcdefghijklmnop12345 with eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl " +
        "token 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08 call +91 98765 43210 or 9876543210",
    );
    expect(out).not.toMatch(/priya|abcdefghijklmnop12345|eyJ|9f86d0|98765|9876543210/);
    expect(out).toContain("[email]");
    expect(out).toContain("Bearer [Filtered]");
  });

  it("leaves ordinary text alone", () => {
    expect(scrubText("Edition 3 of 25 reserved for order AST-01J8")).toBe("Edition 3 of 25 reserved for order AST-01J8");
  });
});

describe("scrubUrl", () => {
  it("filters sensitive query parameters and drops fragments", () => {
    const out = scrubUrl("https://a.example/reset-password?token=abc123&lang=en#access_token=xyz");
    expect(out).toBe(`https://a.example/reset-password?token=${encodeURIComponent(FILTERED)}&lang=en`);
  });

  it("filters email parameters and emails in paths", () => {
    expect(scrubUrl("/confirm?email=a%40b.com")).not.toContain("a%40b.com");
    expect(scrubUrl("/u/someone@example.com")).toBe("/u/[email]");
  });
});

describe("scrubEvent", () => {
  it("strips cookies, bodies, auth headers and user identity beyond an id", () => {
    const event = scrubEvent({
      message: "Login failed for a@b.co",
      user: { id: "usr_1", email: "a@b.co", ip_address: "1.2.3.4", username: "a" },
      request: {
        url: "https://a.example/login?next=/account&code=123456",
        cookies: { "__Host-astitva_session": "secret" },
        data: { password: "hunter2" },
        query_string: "code=123456",
        headers: { Cookie: "x=1", Authorization: "Bearer abcdefghijklmnop", "User-Agent": "UA", "X-Request-Id": "req_1" },
      },
      exception: { values: [{ value: "Duplicate key for email a@b.co" }] },
      breadcrumbs: [{ message: "fetch", data: { url: "/api/x?token=t", password: "p", status: 200 } }],
      extra: { orderNumber: "AST-1", customerEmail: "a@b.co", nested: { apiKey: "k", note: "call 9876543210" } },
    });
    expect(event.user).toEqual({ id: "usr_1" });
    expect(event.request).not.toHaveProperty("cookies");
    expect(event.request).not.toHaveProperty("data");
    expect(event.request?.query_string).toBe(FILTERED);
    expect(event.request?.url).not.toContain("123456");
    expect(event.request?.headers).toEqual({ "User-Agent": "UA", "X-Request-Id": "req_1" });
    expect(event.message).not.toContain("a@b.co");
    expect(event.exception?.values?.[0]?.value).not.toContain("a@b.co");
    expect(event.breadcrumbs?.[0]?.data).toEqual({ url: `/api/x?token=${encodeURIComponent(FILTERED)}`, password: FILTERED, status: 200 });
    expect(event.extra).toEqual({ orderNumber: "AST-1", customerEmail: FILTERED, nested: { apiKey: FILTERED, note: "call [phone]" } });
  });

  it("scrubValue handles arrays and deep nesting", () => {
    expect(scrubValue([{ token: "x" }, "a@b.co"])).toEqual([{ token: FILTERED }, "[email]"]);
    let deep: unknown = "x";
    for (let i = 0; i < 20; i++) deep = { a: deep };
    expect(JSON.stringify(scrubValue(deep))).toContain("[Truncated]");
  });

  it("breadcrumb navigation URLs are scrubbed", () => {
    const crumb = scrubBreadcrumb({ data: { from: "/reset?token=a", to: "/account" } });
    expect(crumb.data?.["from"]).toBe(`/reset?token=${encodeURIComponent(FILTERED)}`);
  });
});

describe("sentryOptions", () => {
  it("default PII off and scrubbing hooks wired", () => {
    const o = sentryOptions({ dsn: "https://k@o1.ingest.sentry.io/1", environment: "test", tracesSampleRate: 0 });
    expect(o.sendDefaultPii).toBe(false);
    const e = o.beforeSend({ user: { id: "u", email: "a@b.co" } });
    expect(e.user).toEqual({ id: "u" });
    expect(o).not.toHaveProperty("release");
  });

  it("traces sample rate: explicit value, else 10% in production, 0 elsewhere", () => {
    expect(tracesSampleRate("0.25", "production")).toBe(0.25);
    expect(tracesSampleRate("2", "production")).toBe(0.1);
    expect(tracesSampleRate(undefined, "production")).toBe(0.1);
    expect(tracesSampleRate("", "local")).toBe(0);
  });
});
