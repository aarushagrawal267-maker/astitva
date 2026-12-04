"use client";

import { Link } from "@/components/ui/link";
import { FormMessage, SubmitButton } from "./form-parts";
import { SentNotice } from "./sent-notice";
import { previewConfirmEmail } from "./preview-actions";
import { useAuthForm } from "./use-auth-form";
import { FIELD } from "./validation";
import { TextLink } from "@/components/system/text-link";

const noChecks = () => ({});

/**
 * The EMAIL_VERIFY landing (§3.21). Opening the link only shows this button: the token is consumed by
 * POST (§10.2), so a mail scanner that follows the link cannot use it up.
 */
export function ConfirmEmailForm({ token }: { token: string }) {
  const form = useAuthForm(previewConfirmEmail, noChecks);

  if (form.state.status === "success") {
    return (
      <SentNotice
        heading="Confirmation received"
        action={
          <TextLink href="/account">
            Go to your account
          </TextLink>
        }
      >
        {form.state.message}
      </SentNotice>
    );
  }

  return (
    <form {...form.formProps} aria-labelledby="confirm-heading" className="grid gap-6" data-testid="confirm-email-form">
      <h2 id="confirm-heading" className="sr-only">
        Confirm your email address
      </h2>
      <FormMessage status={form.state.status} message={form.message} id={form.messageId} />
      {form.state.status === "error" ? (
        <p className="type-small">
          Confirmation links work once and last 24 hours. If your email is already confirmed, you can{" "}
          <Link href="/login" variant="inline">
            sign in
          </Link>
          .
        </p>
      ) : null}
      <input type="hidden" name={FIELD.token} value={token} />
      <SubmitButton pendingLabel="Confirming…">Confirm my email</SubmitButton>
    </form>
  );
}
