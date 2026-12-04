/**
 * FRONTEND-ONLY MODE: stand-ins for the identity Server Actions (§10.2), run in the browser. They keep
 * the useActionState contract `(prev, formData) => Promise<FormState>` so the forms can be pointed at
 * the real Server Actions later without changing their markup. Nothing is sent anywhere.
 */
import {
  hasErrors,
  readToken,
  validateForgotPassword,
  validateLogin,
  validateRegister,
  validateResetPassword,
  FIELD,
  type FieldErrors,
} from "./validation";

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

export const PREVIEW_LABEL = "Preview — accounts are not live yet";

/** A short, honest pause so the pending label is seen; no fake network work beyond that. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 450));

async function run(form: FormData, validate: (form: FormData) => FieldErrors, message: string): Promise<FormState> {
  await settle();
  const fieldErrors = validate(form);
  if (hasErrors(fieldErrors)) return { status: "error", message: "Some details need attention.", fieldErrors };
  return { status: "success", message };
}

export function previewLogin(_prev: FormState, form: FormData): Promise<FormState> {
  return run(form, validateLogin, "Signing you in to the demonstration account.");
}

export function previewRegister(_prev: FormState, form: FormData): Promise<FormState> {
  return run(
    form,
    validateRegister,
    "When accounts open, we will send a link to confirm your email address. It will work once and last 24 hours. Nothing has been sent or stored.",
  );
}

export function previewForgotPassword(_prev: FormState, form: FormData): Promise<FormState> {
  return run(
    form,
    validateForgotPassword,
    "If an account exists for that address, the house will send a link to set a new password. The link works once and lasts 30 minutes. In this preview nothing has been sent.",
  );
}

export function previewResetPassword(_prev: FormState, form: FormData): Promise<FormState> {
  return run(
    form,
    validateResetPassword,
    "When accounts are live, setting a password signs you out on every device and the house emails you to say it changed. Nothing has been stored.",
  );
}

export async function previewConfirmEmail(_prev: FormState, form: FormData): Promise<FormState> {
  await settle();
  const raw = form.get(FIELD.token);
  if (!readToken(typeof raw === "string" ? raw : null)) return { status: "error", message: "This link has expired or has already been used." };
  return { status: "success", message: "When accounts are live, this confirms your address and opens certificates and privacy requests." };
}
