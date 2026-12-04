"use client";

import { Link } from "@/components/ui/link";
import { FormMessage, PreviewNote, PasswordField, SubmitButton } from "./form-parts";
import { SentNotice } from "./sent-notice";
import { previewResetPassword, PREVIEW_LABEL } from "./preview-actions";
import { useAuthForm } from "./use-auth-form";
import { FIELD, PASSWORD_HINT, PASSWORD_MAX, PASSWORD_MIN, validateResetPassword } from "./validation";
import { TextLink } from "@/components/system/text-link";

/**
 * Set a new password from an emailed PASSWORD_RESET link (§10.2). The token travels as a hidden field
 * and is consumed by POST only, so mail scanners that open the link cannot burn it. On failure
 * (expired or used link) the form offers a fresh link.
 */
export function ResetPasswordForm({ token }: { token: string }) {
  const form = useAuthForm(previewResetPassword, validateResetPassword);

  if (form.state.status === "success") {
    return (
      <SentNotice
        heading="New password accepted"
        action={
          <TextLink href="/login">
            Sign in
          </TextLink>
        }
      >
        {form.state.message}
      </SentNotice>
    );
  }

  const tokenProblem = form.state.status === "error" && (form.state.fieldErrors?.[FIELD.token]?.length ?? 0) > 0;

  return (
    <form {...form.formProps} aria-labelledby="reset-heading" className="grid gap-6" data-testid="reset-password-form">
      <h2 id="reset-heading" className="sr-only">
        Choose a new password
      </h2>
      <FormMessage
        status={form.state.status}
        message={tokenProblem ? (form.state.fieldErrors?.[FIELD.token]?.[0] ?? form.message) : form.message}
        id={form.messageId}
      />
      <PreviewNote>{PREVIEW_LABEL}. Nothing is stored.</PreviewNote>
      {form.state.status === "error" && (tokenProblem || !form.state.fieldErrors) ? (
        <p className="type-small">
          Reset links work once and last 30 minutes.{" "}
          <Link href="/forgot-password" variant="inline">
            Request a new link
          </Link>
          .
        </p>
      ) : null}
      <input type="hidden" name={FIELD.token} value={token} />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        hint={PASSWORD_HINT}
        error={form.errorFor(FIELD.password)}
        constraints={{ minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX }}
      />
      <SubmitButton pendingLabel="Saving…">Set new password</SubmitButton>
    </form>
  );
}
