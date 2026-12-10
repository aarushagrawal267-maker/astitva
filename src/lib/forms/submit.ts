// Sends a website form submission to the house inbox.
//
// The site is published as a static site (GitHub Pages), so there is no server of our own to send email.
// Submissions are relayed by FormSubmit (https://formsubmit.co), a form-to-email service that needs no account.
// The first submission sends an activation email to the inbox below; someone must click "Activate form" once,
// after which every submission arrives as an email.
//
// Never send passwords, card numbers or other secrets through this function. As a second line of defence,
// password-, card- and token-like field names are dropped, and card-number-like digit runs are redacted.

export const HOUSE_INBOX = "astitva.india23@gmail.com";
export const FORMSUBMIT_ORIGIN = "https://formsubmit.co";
/** JSON endpoint used with JavaScript. */
export const FORMSUBMIT_AJAX_ENDPOINT = `${FORMSUBMIT_ORIGIN}/ajax/${HOUSE_INBOX}`;
/** Plain form `action` for the no-JavaScript path (the browser posts, FormSubmit redirects to `_next`). */
export const FORMSUBMIT_POST_ACTION = `${FORMSUBMIT_ORIGIN}/${HOUSE_INBOX}`;

/** Prefix on every email subject, so the inbox can filter website mail. */
export const SUBJECT_PREFIX = "ASTITVA website · ";

export type HouseFormName =
  | "contact"
  | "bespoke"
  | "gifting"
  | "trade"
  | "partners"
  | "newsletter"
  | "craft-interest"
  | "commission-request"
  | "account-request"
  | "email-preferences"
  | "collaboration";

export type SubmitResult = { ok: true } | { ok: false; error: string };

export type FieldValue = string | number | boolean | null | undefined;

const MAX_VALUE_LENGTH = 5000;
const TIMEOUT_MS = 15_000;

/** Words that mark a field as secret. Matched against whole words of the key, so "pincode" or "shipping" pass. */
const FORBIDDEN_WORDS = new Set([
  "pass",
  "password",
  "passwd",
  "passcode",
  "passphrase",
  "pwd",
  "card",
  "cardnumber",
  "cc",
  "ccnum",
  "ccnumber",
  "cvv",
  "cvc",
  "cvv2",
  "otp",
  "pin",
  "secret",
  "token",
  "apikey",
  "iban",
]);

/** Splits "confirmPassword", "card_number", "new-pass" into lowercase words. */
function keyWords(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** True for keys that must never leave the browser: passwords, card data, one-time codes, tokens. */
export function isForbiddenKey(key: string): boolean {
  const words = keyWords(key);
  if (words.some((w) => FORBIDDEN_WORDS.has(w))) return true;
  // Joined forms such as "newpassword", "creditcard", "cardnumber", "apikey".
  const joined = words.join("");
  return /password|passwd|passcode|creditcard|cardnumber|cardno|securitycode|apikey|secret/.test(joined);
}

/** Luhn checksum, used to recognise card numbers typed into free-text fields. */
function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

const CARD_LIKE = /\b\d(?:[ -]?\d){12,18}\b/g;

/** Replaces anything that looks like a payment card number (13–19 digits passing Luhn). */
export function redactCardNumbers(text: string): string {
  return text.replace(CARD_LIKE, (match) => {
    const digits = match.replace(/\D/g, "");
    return digits.length >= 13 && digits.length <= 19 && passesLuhn(digits) ? "[card number removed]" : match;
  });
}

const PHONE_KEY = /phone|tel|mobile|whatsapp/i;
const EMAIL_PATTERN = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

/** The JSON body sent to FormSubmit. Exported for tests. */
export function buildBody(input: {
  form: HouseFormName;
  subject: string;
  fields: Record<string, FieldValue>;
  replyTo?: string | undefined;
  page?: string | undefined;
  now?: Date;
}): Record<string, string> {
  const body: Record<string, string> = {
    _subject: `${SUBJECT_PREFIX}${input.subject.replace(/\s+/g, " ").trim()}`,
    _template: "table",
    _captcha: "false",
    form: input.form,
  };
  for (const [rawKey, value] of Object.entries(input.fields)) {
    const key = rawKey.trim();
    // "_" keys are FormSubmit settings (_cc, _autoresponse, _next…); the caller cannot set them through fields.
    if (!key || key.startsWith("_") || key in body || isForbiddenKey(key)) continue;
    if (value === null || value === undefined) continue;
    let text = String(value).trim();
    if (!text) continue;
    if (!PHONE_KEY.test(key)) text = redactCardNumbers(text);
    body[key] = text.slice(0, MAX_VALUE_LENGTH);
  }
  if (input.page) body["page"] = input.page;
  body["submittedAt"] = (input.now ?? new Date()).toISOString();
  const replyTo = input.replyTo?.trim();
  if (replyTo && EMAIL_PATTERN.test(replyTo)) body["_replyto"] = replyTo;
  return body;
}

export const SEND_ERROR = `We could not send this just now. Please try again, or write to ${HOUSE_INBOX}.`;
export const ACTIVATION_ERROR = `This form is waiting to be switched on. An activation email has been sent to ${HOUSE_INBOX}; once it is confirmed, messages arrive. Meanwhile, please write to ${HOUSE_INBOX}.`;
export const OFFLINE_ERROR = `We could not send this just now. Please check your connection, or write to ${HOUSE_INBOX}.`;

/** A "simple" cross-origin POST (form-encoded, no custom headers): no CORS preflight, always sent by the browser. */
async function sendSimple(body: Record<string, string>): Promise<boolean> {
  try {
    await fetch(FORMSUBMIT_AJAX_ENDPOINT, { method: "POST", mode: "no-cors", body: new URLSearchParams(body) });
    return true;
  } catch {
    return false;
  }
}

/** Sends one form submission by email. Field values are trimmed; empty fields are dropped. */
export async function submitToHouse(input: {
  form: HouseFormName;
  subject: string;
  fields: Record<string, FieldValue>;
  replyTo?: string | undefined;
  /** The honeypot field's value. A person never fills it; when it has a value nothing is sent. */
  honeypot?: string | undefined;
}): Promise<SubmitResult> {
  if (input.honeypot && input.honeypot.trim()) return { ok: true };
  const body = buildBody({
    form: input.form,
    subject: input.subject,
    fields: input.fields,
    replyTo: input.replyTo,
    page: typeof window !== "undefined" ? window.location.href : undefined,
  });

  const controller = typeof AbortController !== "undefined" ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : undefined;
  try {
    const res = await fetch(FORMSUBMIT_AJAX_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: `${SEND_ERROR} (FormSubmit replied ${res.status}${text ? `: ${text.slice(0, 160)}` : ""})` };
    }
    // FormSubmit answers 200 with { success: "false" } when it refuses (for example before activation).
    const data = (await res.json().catch(() => null)) as { success?: unknown; message?: unknown } | null;
    if (data && (data.success === false || data.success === "false")) {
      const message = typeof data.message === "string" ? data.message : "";
      if (/activat/i.test(message)) return { ok: false, error: ACTIVATION_ERROR };
      return { ok: false, error: message ? `${SEND_ERROR} (FormSubmit: ${message.slice(0, 200)})` : SEND_ERROR };
    }
    return { ok: true };
  } catch {
    // The JSON request can be refused by the browser (CORS, extensions, the service before activation).
    // Fall back to a plain form post, which browsers always allow; its reply cannot be read, so it counts as sent.
    return (await sendSimple(body)) ? { ok: true } : { ok: false, error: OFFLINE_ERROR };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
