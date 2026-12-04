import "server-only";
import { sendEmail } from "@/server/modules/platform";
import { logger } from "@/server/core/logger";
import { appUrl } from "./config";

// Account emails (§10.2, §10.5). Plain text plus a light HTML twin in house voice; the
// notifications module may later replace the bodies with its templates. Sent after commit,
// never inside a transaction (§7.2). A failed send is logged, never thrown to the caller, so
// responses stay identical whether or not an account exists (§10.2).

function link(path: string, params: Record<string, string> = {}): string {
  const url = new URL(path, appUrl());
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

function html(paragraphs: string[], action?: { label: string; href: string }): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.href)}" style="color:#5b1a2a">${escapeHtml(action.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="en"><body style="font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#1c1a17;background:#f7f3ec;padding:32px"><div style="max-width:560px;margin:0 auto">${body}${button}<p style="margin:32px 0 0;font-size:14px;color:#5c564d">ASTITVA</p></div></body></html>`;
}

async function deliver(input: { to: string; subject: string; paragraphs: string[]; action?: { label: string; href: string }; tag: string }) {
  const text = [...input.paragraphs, ...(input.action ? [`${input.action.label}: ${input.action.href}`] : []), "", "ASTITVA"].join("\n\n");
  try {
    await sendEmail({ to: input.to, subject: input.subject, text, html: html(input.paragraphs, input.action), tag: input.tag });
  } catch (error) {
    logger.error({ err: error, tag: input.tag }, "account email failed");
  }
}

export function sendVerifyEmail(to: string, token: string) {
  return deliver({
    to,
    subject: "Confirm your email address",
    paragraphs: [
      "Thank you for creating an ASTITVA account.",
      "Please confirm your email address. The link is valid for 24 hours and can be used once.",
    ],
    action: { label: "Confirm my email", href: link("/confirm-email", { token }) },
    tag: "auth.verify_email",
  });
}

export function sendAlreadyRegistered(to: string) {
  return deliver({
    to,
    subject: "You already have an ASTITVA account",
    paragraphs: [
      "Someone, perhaps you, tried to create an account with this email address. You already have one.",
      "If you have forgotten your password, you can choose a new one. If this wasn't you, you can ignore this email.",
    ],
    action: { label: "Choose a new password", href: link("/forgot-password") },
    tag: "auth.already_registered",
  });
}

export function sendPasswordReset(to: string, token: string) {
  return deliver({
    to,
    subject: "Choose a new password",
    paragraphs: [
      "We received a request to reset the password for your ASTITVA account.",
      "The link is valid for 30 minutes and can be used once. If you didn't ask for this, you can ignore this email; your password stays as it is.",
    ],
    action: { label: "Choose a new password", href: link("/reset-password", { token }) },
    tag: "auth.password_reset",
  });
}

export function sendPasswordChanged(to: string) {
  return deliver({
    to,
    subject: "Your password was changed",
    paragraphs: [
      "The password for your ASTITVA account was just changed, and every device was signed out.",
      "If this wasn't you, please reset your password straight away and write to us.",
    ],
    action: { label: "Reset my password", href: link("/forgot-password") },
    tag: "auth.password_changed",
  });
}

export function sendSignInAttempts(to: string, resetToken: string | null) {
  return deliver({
    to,
    subject: "Someone tried to sign in to your account",
    paragraphs: [
      "There were several unsuccessful attempts to sign in to your ASTITVA account, so we have paused sign-in for 15 minutes.",
      "If this was you, you can try again later or choose a new password now. If it wasn't, we recommend choosing a new password.",
    ],
    ...(resetToken ? { action: { label: "Choose a new password", href: link("/reset-password", { token: resetToken }) } } : {}),
    tag: "auth.signin_attempts",
  });
}

export function sendMagicLink(to: string, token: string) {
  return deliver({
    to,
    subject: "Your sign-in link",
    paragraphs: [
      "Use the link below to sign in to ASTITVA. It is valid for 15 minutes, can be used once, and works only in the browser where you asked for it.",
    ],
    action: { label: "Continue signing in", href: link("/login", { token }) },
    tag: "auth.magic_link",
  });
}

export function sendCheckoutCode(to: string, code: string) {
  return deliver({
    to,
    subject: `Your sign-in code: ${code}`,
    paragraphs: [`Your ASTITVA sign-in code is ${code}.`, "It is valid for a few minutes. If you didn't ask for it, you can ignore this email."],
    tag: "auth.checkout_code",
  });
}

export function sendStaffInvitation(to: string, token: string) {
  return deliver({
    to,
    subject: "Your ASTITVA console access",
    paragraphs: [
      "You have been given access to the ASTITVA console.",
      "Choose your password with the link below (valid for 72 hours, single use). At your first sign-in at /admin/login you will set up an authenticator app; a code from it is required every time.",
    ],
    action: { label: "Choose my password", href: link("/reset-password", { token }) },
    tag: "auth.staff_invitation",
  });
}
