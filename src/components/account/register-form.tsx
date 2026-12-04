"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { AlertIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { FormMessage, PreviewNote, PasswordField, SubmitButton } from "./form-parts";
import { SentNotice } from "./sent-notice";
import { Turnstile } from "./turnstile";
import { previewRegister, PREVIEW_LABEL } from "./preview-actions";
import { useAuthForm } from "./use-auth-form";
import { FIELD, NAME_MAX, PASSWORD_HINT, PASSWORD_MAX, PASSWORD_MIN, validateRegister } from "./validation";
import { TextLink } from "@/components/system/text-link";

/**
 * Create an account (§3.21): name, email, password, optional newsletter (unticked), terms
 * acknowledgement. An address that already has an account gets an email instead of an error (§10.2),
 * so success always reads the same: check your inbox.
 */
export function RegisterForm({ turnstileSiteKey }: { turnstileSiteKey: string | undefined }) {
  const form = useAuthForm(previewRegister, validateRegister);

  if (form.state.status === "success") {
    return (
      <SentNotice
        heading="Details accepted"
        action={
          <TextLink href="/account">
            See the demonstration account
          </TextLink>
        }
      >
        {form.state.message}
      </SentNotice>
    );
  }

  const termsErrors = form.errorFor(FIELD.terms) ?? [];
  const termsErrorId = "register-terms-error";

  return (
    <form {...form.formProps} aria-labelledby="register-heading" className="grid gap-6" data-testid="register-form">
      <h2 id="register-heading" className="sr-only">
        Your details
      </h2>
      <FormMessage status={form.state.status} message={form.message} id={form.messageId} />
      <PreviewNote>{PREVIEW_LABEL}. Your details are checked here and not sent or stored.</PreviewNote>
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
      <SubmitButton pendingLabel="Creating your account…">Create account</SubmitButton>
    </form>
  );
}
