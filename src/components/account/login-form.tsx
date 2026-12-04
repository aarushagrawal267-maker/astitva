"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { FormMessage, PasswordField, SubmitButton } from "./form-parts";
import { previewLogin, PREVIEW_LABEL } from "./preview-actions";
import { useAuthForm } from "./use-auth-form";
import { FIELD, validateLogin } from "./validation";

/**
 * Sign in (§3.21, §10.2). Failures come back from the server as one generic message (no account
 * enumeration); the form keeps the email and moves focus to the message.
 */
export function LoginForm({ next, initialEmail }: { next: string; initialEmail?: string | undefined }) {
  const form = useAuthForm(previewLogin, validateLogin);
  return (
    <form {...form.formProps} aria-labelledby="login-heading" className="grid gap-6" data-testid="login-form">
      <h2 id="login-heading" className="sr-only">
        Sign in with your email and password
      </h2>
      <FormMessage status={form.state.status} message={form.message} id={form.messageId} />
      <input type="hidden" name={FIELD.next} value={next} />
      <Field label="Email" error={form.errorFor(FIELD.email)} required>
        <Input
          name={FIELD.email}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={initialEmail}
        />
      </Field>
      <div className="grid gap-1">
        <PasswordField label="Password" autoComplete="current-password" error={form.errorFor(FIELD.password)} />
        <p className="type-small">
          <Link href="/forgot-password" variant="standalone">
            Forgotten your password?
          </Link>
        </p>
      </div>
      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
