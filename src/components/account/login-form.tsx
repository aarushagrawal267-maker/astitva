"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormMessage, PreviewNote, PasswordField, SubmitButton } from "./form-parts";
import { previewLogin, PREVIEW_LABEL } from "./preview-actions";
import { useAuthForm } from "./use-auth-form";
import { FIELD, validateLogin } from "./validation";
import { TextLink } from "@/components/system/text-link";

/**
 * Sign in (§3.21, §10.2). Preview: client checks only, then the demonstration account at `next`.
 * When identity is wired, failures return one generic message (no account enumeration).
 */
export function LoginForm({ next, initialEmail }: { next: string; initialEmail?: string | undefined }) {
  const form = useAuthForm(previewLogin, validateLogin);
  const router = useRouter();
  const signedIn = form.state.status === "success";
  // Preview: a valid sign-in opens the demonstration account.
  useEffect(() => {
    if (signedIn) router.push(next);
  }, [signedIn, next, router]);
  return (
    <form {...form.formProps} aria-labelledby="login-heading" className="grid gap-6" data-testid="login-form">
      <h2 id="login-heading" className="sr-only">
        Sign in with your email and password
      </h2>
      <FormMessage status={form.state.status} message={form.message} id={form.messageId} />
      <PreviewNote>{PREVIEW_LABEL}. Any email and password opens the demonstration account.</PreviewNote>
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
          <TextLink href="/forgot-password">
            Forgotten your password?
          </TextLink>
        </p>
      </div>
      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
