// Sends a website form submission to the house inbox.
//
// The site is published as a static site (GitHub Pages), so there is no server of our own to send email.
// Submissions are relayed by FormSubmit (https://formsubmit.co), a form-to-email service that needs no account.
// The first submission sends an activation email to the inbox below; someone must click "Activate form" once,
// after which every submission arrives as an email.
//
// Never send passwords, card numbers or other secrets through this function.

export const HOUSE_INBOX = "astitva.india23@gmail.com";
const ENDPOINT = `https://formsubmit.co/ajax/${HOUSE_INBOX}`;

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
  | "email-preferences";

export type SubmitResult = { ok: true } | { ok: false; error: string };

const FORBIDDEN_KEYS = /pass(word)?|card|cvv|cvc|otp|pin|secret|token/i;

/** Sends one form submission by email. Field values are trimmed; empty fields are dropped. */
export async function submitToHouse(input: {
  form: HouseFormName;
  subject: string;
  fields: Record<string, string | number | boolean | null | undefined>;
  replyTo?: string;
}): Promise<SubmitResult> {
  const body: Record<string, string> = {
    _subject: `ASTITVA website · ${input.subject}`,
    _template: "table",
    _captcha: "false",
    form: input.form,
    page: typeof window !== "undefined" ? window.location.href : "",
    submittedAt: new Date().toISOString(),
  };
  for (const [key, value] of Object.entries(input.fields)) {
    if (FORBIDDEN_KEYS.test(key)) continue;
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (text) body[key] = text.slice(0, 5000);
  }
  if (input.replyTo) body["_replyto"] = input.replyTo;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { ok: false, error: "We could not send this just now. Please try again, or write to " + HOUSE_INBOX + "." };
    return { ok: true };
  } catch {
    return { ok: false, error: "We could not send this just now. Please check your connection, or write to " + HOUSE_INBOX + "." };
  }
}
