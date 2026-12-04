"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { FormMessage, PreviewNote, SubmitButton } from "./form-parts";
import { SentNotice } from "./sent-notice";
import { Turnstile } from "./turnstile";
import { previewForgotPassword, PREVIEW_LABEL } from "./preview-actions";
import { useAuthForm } from "./use-auth-form";
import { FIELD, validateForgotPassword } from "./validation";

/** The neutral response (§3.21, §10.2): the same words whether or not an account exists. */
export const RESET_SENT_COPY =
  "If an account exists for that address, we have sent a link to set a new password. The link works once and lasts 30 minutes.";

export function ForgotPasswordForm({ turnstileSiteKey }: { turnstileSiteKey: string | undefined }) {
  const form = useAuthForm(previewForgotPassword, validateForgotPassword);

  if (form.state.status === "success") {
    return (
      <SentNotice
        heading="Link requested"
        action={
          <Link href="/login" variant="standalone">
            Return to sign in
          </Link>
        }
      >
        {form.state.message ?? RESET_SENT_COPY}
      </SentNotice>
    );
  }

  return (
    <form {...form.formProps} aria-labelledby="forgot-heading" className="grid gap-6" data-testid="forgot-password-form">
      <h2 id="forgot-heading" className="sr-only">
        Request a reset link
      </h2>
      <FormMessage status={form.state.status} message={form.message} id={form.messageId} />
      <PreviewNote>{PREVIEW_LABEL}. No email is sent.</PreviewNote>
      <Field label="Email" hint="The address you use to sign in." error={form.errorFor(FIELD.email)} required>
        <Input name={FIELD.email} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} />
      </Field>
      {turnstileSiteKey ? <Turnstile siteKey={turnstileSiteKey} action="forgot-password" /> : null}
      <SubmitButton pendingLabel="Sending…">Send the link</SubmitButton>
    </form>
  );
}
