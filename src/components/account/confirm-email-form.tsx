"use client";

import { Link } from "@/components/ui/link";
import { FormMessage, SubmitButton } from "./form-parts";
import { SentNotice } from "./sent-notice";
import { useAuthForm, type AuthAction } from "./use-auth-form";
import { FIELD } from "./validation";

const noChecks = () => ({});

/**
 * The EMAIL_VERIFY landing (§3.21). Opening the link only shows this button: the token is consumed by
 * POST (§10.2), so a mail scanner that follows the link cannot use it up.
 */
export function ConfirmEmailForm({ token, action }: { token: string; action: AuthAction }) {
  const form = useAuthForm(action, noChecks);

  if (form.state.status === "success") {
    return (
      <SentNotice
        heading="Your email is confirmed"
        action={
          <Link href="/account" variant="standalone">
            Go to your account
          </Link>
        }
      >
        {form.state.message ?? "Thank you. Your certificates and privacy requests are now open to you."}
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
          . Otherwise sign in and request a fresh link from your account.
        </p>
      ) : null}
      <input type="hidden" name={FIELD.token} value={token} />
      <SubmitButton pendingLabel="Confirming…">Confirm my email</SubmitButton>
    </form>
  );
}
