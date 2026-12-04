import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FORMSUBMIT_AJAX_ENDPOINT,
  HOUSE_INBOX,
  buildBody,
  isForbiddenKey,
  redactCardNumbers,
  submitToHouse,
} from "./submit";

function okResponse(body: unknown = { success: "true" }) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("isForbiddenKey", () => {
  it.each([
    "password",
    "Password",
    "confirmPassword",
    "new_password",
    "pass",
    "passwd",
    "pwd",
    "cardNumber",
    "card_number",
    "creditCard",
    "cvv",
    "CVC",
    "otp",
    "pin",
    "secret",
    "token",
    "apiKey",
  ])("drops %s", (key) => expect(isForbiddenKey(key)).toBe(true));
  it.each([
    "name",
    "email",
    "pincode",
    "shipping",
    "passport",
    "message",
    "company",
    "Phone or WhatsApp",
    "Your brief",
  ])("keeps %s", (key) => expect(isForbiddenKey(key)).toBe(false));
});

describe("redactCardNumbers", () => {
  it("removes Luhn-valid card numbers and keeps other numbers", () => {
    expect(redactCardNumbers("card 4242 4242 4242 4242 thanks")).toBe("card [card number removed] thanks");
    expect(redactCardNumbers("order 12345, call +91 98200 00000")).toBe("order 12345, call +91 98200 00000");
  });
});

describe("buildBody", () => {
  const now = new Date("2026-12-04T10:00:00.000Z");

  it("builds the FormSubmit body with subject, settings, trimmed fields and reply-to", () => {
    const body = buildBody({
      form: "contact",
      subject: "  Contact — Press —   Asha Rao ",
      fields: { name: "  Asha Rao  ", email: " asha@example.com ", message: "\n Hello there \n" },
      replyTo: " asha@example.com ",
      page: "https://example.test/contact/",
      now,
    });
    expect(body).toEqual({
      _subject: "ASTITVA website · Contact — Press — Asha Rao",
      _template: "table",
      _captcha: "false",
      form: "contact",
      name: "Asha Rao",
      email: "asha@example.com",
      message: "Hello there",
      page: "https://example.test/contact/",
      submittedAt: "2026-12-04T10:00:00.000Z",
      _replyto: "asha@example.com",
    });
  });

  it("drops password-like keys, FormSubmit settings, and empty values", () => {
    const body = buildBody({
      form: "account-request",
      subject: "Account request — Asha",
      fields: {
        name: "Asha",
        password: "hunter2-long-enough",
        confirmPassword: "hunter2-long-enough",
        cardNumber: "4242424242424242",
        cvv: "123",
        _cc: "attacker@example.com",
        _next: "https://evil.example",
        form: "contact",
        empty: "   ",
        missing: undefined,
        nothing: null,
      },
      now,
    });
    expect(body).not.toHaveProperty("password");
    expect(body).not.toHaveProperty("confirmPassword");
    expect(body).not.toHaveProperty("cardNumber");
    expect(body).not.toHaveProperty("cvv");
    expect(body).not.toHaveProperty("_cc");
    expect(body).not.toHaveProperty("_next");
    expect(body).not.toHaveProperty("empty");
    expect(body).not.toHaveProperty("missing");
    expect(body).not.toHaveProperty("nothing");
    expect(body["form"]).toBe("account-request");
    expect(body["name"]).toBe("Asha");
    expect(JSON.stringify(body)).not.toContain("hunter2");
  });

  it("stringifies numbers and booleans, caps long values, and ignores a malformed reply-to", () => {
    const body = buildBody({
      form: "gifting",
      subject: "Gifting request — Ravi",
      fields: { quantity: 12, consent: true, notes: "x".repeat(6000) },
      replyTo: "a@example.com, b@example.com",
      now,
    });
    expect(body["quantity"]).toBe("12");
    expect(body["consent"]).toBe("true");
    expect(body["notes"]).toHaveLength(5000);
    expect(body).not.toHaveProperty("_replyto");
  });
});

describe("submitToHouse", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts JSON to the FormSubmit AJAX endpoint without the password", async () => {
    fetchMock.mockResolvedValue(okResponse());
    const result = await submitToHouse({
      form: "newsletter",
      subject: "Newsletter sign-up",
      fields: { email: "  reader@example.com ", password: "never-send-this" },
      replyTo: "reader@example.com",
    });
    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(FORMSUBMIT_AJAX_ENDPOINT);
    expect(url).toBe(`https://formsubmit.co/ajax/${HOUSE_INBOX}`);
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ "Content-Type": "application/json", Accept: "application/json" });
    const sent = JSON.parse(String(init?.body)) as Record<string, string>;
    expect(sent).toMatchObject({
      _subject: "ASTITVA website · Newsletter sign-up",
      _captcha: "false",
      _template: "table",
      _replyto: "reader@example.com",
      form: "newsletter",
      email: "reader@example.com",
    });
    expect(sent).not.toHaveProperty("password");
    expect(String(init?.body)).not.toContain("never-send-this");
  });

  it("reports an HTTP failure with the house email as a fallback", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 500 }));
    const result = await submitToHouse({ form: "contact", subject: "Contact", fields: { name: "A" } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(HOUSE_INBOX);
  });

  it("treats FormSubmit's { success: 'false' } as a failure", async () => {
    fetchMock.mockResolvedValue(okResponse({ success: "false", message: "This form needs Activation." }));
    const result = await submitToHouse({ form: "contact", subject: "Contact", fields: { name: "A" } });
    expect(result.ok).toBe(false);
  });

  it("falls back to a plain form post when the JSON request is refused", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(new Response(null, { status: 200 }));
    const result = await submitToHouse({ form: "contact", subject: "Contact", fields: { name: "A" } });
    expect(result.ok).toBe(true);
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(init.mode).toBe("no-cors");
    expect(init.body).toBeInstanceOf(URLSearchParams);
  });

  it("reports a network error with the house email when both attempts fail", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const result = await submitToHouse({ form: "contact", subject: "Contact", fields: { name: "A" } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(HOUSE_INBOX);
  });

  it("sends nothing when the honeypot is filled", async () => {
    const result = await submitToHouse({
      form: "contact",
      subject: "Contact",
      fields: { name: "Bot" },
      honeypot: "http://spam",
    });
    expect(result).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
