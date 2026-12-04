"use client";
/**
 * The auth pages' query string (?next=, ?token=) is read in the browser, so /login, /reset-password
 * and /confirm-email prerender statically (static export). Render each inside <Suspense>.
 */
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { ConfirmEmailForm } from "./confirm-email-form";
import { LoginForm } from "./login-form";
import { ResetPasswordForm } from "./reset-password-form";
import { readToken, safeReturnPath } from "./validation";

/** Sign-in form that returns to ?next= (a same-site path only). */
export function LoginFormFromQuery() {
  return <LoginForm next={safeReturnPath(useSearchParams().get("next"))} />;
}

/** New-password form for ?token=, or `problem` when the link has no usable token. */
export function ResetPasswordFromQuery({ problem }: { problem: ReactNode }) {
  const token = readToken(useSearchParams().get("token"));
  return token ? <ResetPasswordForm token={token} /> : <>{problem}</>;
}

/** Confirm-email button for ?token=, or `problem` when the link has no usable token. */
export function ConfirmEmailFromQuery({ problem }: { problem: ReactNode }) {
  const token = readToken(useSearchParams().get("token"));
  return token ? <ConfirmEmailForm token={token} /> : <>{problem}</>;
}
