"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { AlertIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { useEffect, useOptimistic, useRef } from "react";
import { Button } from "@/components/ui/button";
import { HOUSE_EMAIL_FALLBACK, SENDING_LABEL, THANK_YOU } from "@/lib/forms/house-form";
import { submitToHouse } from "@/lib/forms/submit";
import { FormMessage, PasswordField } from "./form-parts";
import { Turnstile } from "./turnstile";
import type { FormState } from "./preview-actions";
import { useAuthForm } from "./use-auth-form";
import { FIELD, hasErrors, NAME_MAX, PASSWORD_HINT, PASSWORD_MAX, PASSWORD_MIN, validateRegister } from "./validation";
import { REPLY_WINDOW } from "@/messages/en/shell";

const REPLY = `We reply within ${REPLY_WINDOW.clientCare}.`;

/**
 * Sends an "Account request" to the house: the name and email only. The password is checked here and
 * never leaves the browser (it is not read from the form at all).
 */
async function requestAccount(_prev: FormState, form: FormData): Promise<FormState> {
  const fieldErrors = validateRegister(form);
  if (hasErrors(fieldErrors)) return { status: "error", message: "Some details need attention.", fieldErrors };
  const name = String(form.get(FIELD.name) ?? "").trim();
  const email = String(form.get(FIELD.email) ?? "").trim();
  const sent = await submitToHouse({
    form: "account-request",
    subject: `Account request — ${name}`,
    fields: { name, email },
    replyTo: email,
  });
  if (!sent.ok) return { status: "error", message: sent.error };
  return { status: "success", message: `${THANK_YOU} ${REPLY}` };
}

/** What replaces the form once the request has reached the house. Focus moves to the heading. */
function RequestSent({ children }: { children: string | undefined }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <section aria-labelledby="sent-notice-heading" className="grid gap-4 border-t border-accent-line pt-6" data-testid="sent-notice">
      <h2 id="sent-notice-heading" ref={headingRef} tabIndex={-1} className="type-h3 outline-offset-4">
        Account request received
      </h2>
      <p className="type-body max-w-[46ch]">{children}</p>
    </section>
  );
}

/**
 * Create an account (§3.21): name, email, password, optional newsletter (unticked), terms
 * acknowledgement. While accounts are opened by hand, the form emails the house an "Account request"
 * with the name and email only (requestAccount above); the password is never sent.
 */
export function RegisterForm({ turnstileSiteKey }: { turnstileSiteKey: string | undefined }) {
  // Optimistic "sending" flag: true while the action's transition runs, false again when it settles.
  const [sending, setSending] = useOptimistic(false, (_current: boolean, next: boolean) => next);
  const form = useAuthForm(async (prev, data) => {
    setSending(true);
    return requestAccount(prev, data);
  }, validateRegister);

  if (form.state.status === "success") {
    return <RequestSent>{form.state.message}</RequestSent>;
  }

  const termsErrors = form.errorFor(FIELD.terms) ?? [];
  const termsErrorId = "register-terms-error";

  return (
    <form {...form.formProps} aria-labelledby="register-heading" className="grid gap-6" data-testid="register-form">
      <h2 id="register-heading" className="sr-only">
        Your details
      </h2>
      <FormMessage status={form.state.status} message={form.message} id={form.messageId} />
      <p className="type-small text-text-muted" data-testid="account-request-note">
        Accounts are opened by hand for now. We send the house your name and email only; your password never leaves
        this page. {HOUSE_EMAIL_FALLBACK}
      </p>
      <Field label="Name" hint="As you would like the house to address you." error={form.errorFor(FIELD.name)} required>
        <Input name={FIELD.name} autoComplete="name" maxLength={NAME_MAX} />
      </Field>
      <Field label="Email" error={form.errorFor(FIELD.email)} required>
        <Input name={FIELD.email} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} />
      </Field>
      <PasswordField
        label="Password"
        autoComplete="new-password"
        hint={PASSWORD_HINT}
        error={form.errorFor(FIELD.password)}
        constraints={{ minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX }}
      />

      <fieldset className="grid gap-1 border-t border-line pt-4">
        <legend className="sr-only">Letters and terms</legend>
        <Checkbox
          name={FIELD.newsletter}
          value="on"
          label="Send me letters from the house"
          hint="Occasional news of new work and makers. Optional; you can stop at any time."
        />
        <Checkbox
          name={FIELD.terms}
          value="on"
          required
          invalid={termsErrors.length > 0}
          aria-describedby={termsErrors.length > 0 ? termsErrorId : undefined}
          label={
            <>
              I have read the{" "}
              <Link href="/legal/terms" variant="inline">
                terms of use
              </Link>{" "}
              and the{" "}
              <Link href="/legal/privacy" variant="inline">
                privacy notice
              </Link>
              .
            </>
          }
        />
        <div id={termsErrorId} aria-live="polite">
          {termsErrors.map((message) => (
            <p key={message} className="field-error">
              <AlertIcon />
              <span>{message}</span>
            </p>
          ))}
        </div>
      </fieldset>

      {turnstileSiteKey ? <Turnstile siteKey={turnstileSiteKey} action="register" /> : null}
      <Button type="submit" variant="primary" block pending={sending} pendingLabel={SENDING_LABEL} disabled={sending}>
        Create account
      </Button>
    </form>
  );
}
