/**
 * Client-side checks for the account forms (§6.4: JavaScript adds inline validation; the Server Action
 * re-validates everything). Pure functions, shared by every form so messages read the same everywhere.
 * The rules mirror §10.2: email, and passwords of 10 to 128 characters with no composition rules.
 * The breached-password check runs on the server only.
 */

export type FieldErrors = Record<string, string[]>;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
export const NAME_MAX = 120;

/** The password rule as the visitor reads it, under every new-password field. */
export const PASSWORD_HINT =
  "Use 10 to 128 characters. A long phrase you can remember works well; there are no rules about symbols or numbers. We check it is not on a list of known leaked passwords.";

/** Field names shared with the Server Actions in src/server/actions/auth.ts. */
export const FIELD = {
  name: "name",
  email: "email",
  password: "password",
  token: "token",
  terms: "terms",
  newsletter: "newsletter",
  next: "next",
} as const;

// Deliberately loose: one "@", something on each side, a dot in the domain, no spaces. The server decides.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function add(errors: FieldErrors, field: string, message: string): void {
  (errors[field] ??= []).push(message);
}

export function checkEmail(value: string): string | null {
  const email = value.trim();
  if (email.length === 0) return "Enter your email address.";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return "Enter an email address in the form name@example.com.";
  return null;
}

/** Length counts characters as the visitor sees them (code points), as the server does. */
export function checkNewPassword(value: string): string | null {
  const length = [...value].length;
  if (length === 0) return "Choose a password.";
  if (length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (length > PASSWORD_MAX) return `Use no more than ${PASSWORD_MAX} characters.`;
  return null;
}

export function validateLogin(form: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const email = checkEmail(text(form, FIELD.email));
  if (email) add(errors, FIELD.email, email);
  // Sign-in never applies the new-password rules: older passwords must still work.
  if (text(form, FIELD.password).length === 0) add(errors, FIELD.password, "Enter your password.");
  return errors;
}

export function validateRegister(form: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const name = text(form, FIELD.name).trim();
  if (name.length === 0) add(errors, FIELD.name, "Enter your name.");
  else if (name.length > NAME_MAX) add(errors, FIELD.name, `Use no more than ${NAME_MAX} characters.`);
  const email = checkEmail(text(form, FIELD.email));
  if (email) add(errors, FIELD.email, email);
  const password = checkNewPassword(text(form, FIELD.password));
  if (password) add(errors, FIELD.password, password);
  if (form.get(FIELD.terms) === null) add(errors, FIELD.terms, "Confirm that you have read the terms and the privacy notice.");
  return errors;
}

export function validateForgotPassword(form: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const email = checkEmail(text(form, FIELD.email));
  if (email) add(errors, FIELD.email, email);
  return errors;
}

export function validateResetPassword(form: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const password = checkNewPassword(text(form, FIELD.password));
  if (password) add(errors, FIELD.password, password);
  return errors;
}

export function hasErrors(errors: FieldErrors | undefined): boolean {
  return errors !== undefined && Object.values(errors).some((list) => list.length > 0);
}

/**
 * Only same-site paths are carried through sign-in (no open redirects): a single leading "/", no "//",
 * no backslash and no scheme. Anything else falls back to /account.
 */
export function safeReturnPath(value: string | string[] | undefined | null): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) return "/account";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) return "/account";
  // Never bounce back into the auth pages themselves.
  if (/^\/(login|register|forgot-password|reset-password|confirm-email)(\/|\?|$)/.test(raw)) return "/account";
  return raw;
}

/** Emailed tokens are 256-bit random values, base64url or hex encoded. Anything else is not a token. */
export function readToken(value: string | string[] | undefined | null): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const token = raw.trim();
  return /^[A-Za-z0-9_-]{16,256}$/.test(token) ? token : null;
}
