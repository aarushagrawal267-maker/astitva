"use client";

import { useId, useState, type ReactNode } from "react";
import { useHydrated } from "./use-auth-form";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { AlertIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

/**
 * The form-level message (§6.4): always present as a polite live region so a returned message is
 * announced; focusable so the form can move focus to it after a failed attempt. Errors carry an icon
 * and --error text, never colour alone (§5.12).
 */
export function FormMessage({
  status,
  message,
  id,
}: {
  status: "idle" | "error" | "success";
  message: string | undefined;
  /** The form moves focus here after a failed attempt (useAuthForm's messageId). */
  id: string;
}) {
  const show = Boolean(message) && status !== "idle";
  return (
    <div aria-live="polite" aria-atomic="true">
      {show ? (
        <div
          id={id}
          tabIndex={-1}
          data-form-message={status}
          className={cn(
            "flex items-start gap-3 py-4 type-body outline-offset-4",
            status === "error" ? "text-error-text" : "text-text",
            "border-y border-line",
          )}
        >
          {status === "error" ? <AlertIcon className="mt-0.5 size-5 flex-none" /> : null}
          <p>{message}</p>
        </div>
      ) : null}
    </div>
  );
}

/** The one primary action of the form (§5.8): it reads its pending label from the form, no spinner. */
export function SubmitButton({ children, pendingLabel }: { children: ReactNode; pendingLabel: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" block pending={pending} pendingLabel={pendingLabel}>
      {children}
    </Button>
  );
}

interface PasswordFieldProps {
  label: string;
  name?: string;
  autoComplete: "current-password" | "new-password";
  hint?: ReactNode;
  error: string[] | undefined;
  /** New passwords carry the length limits as native constraints for the no-JS path. */
  constraints?: { minLength: number; maxLength: number };
}

/**
 * Password field with a "Show" / "Hide" toggle button. The toggle only renders after
 * hydration, so the no-JS form is a plain password input.
 */
export function PasswordField({ label, name = "password", autoComplete, hint, error, constraints }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const hydrated = useHydrated();
  const inputId = `pw${useId().replace(/:/g, "")}`;
  return (
    <Field label={label} hint={hint} error={error} required id={inputId}>
      <div className="relative">
        <Input
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={hydrated ? "pe-20" : undefined}
          {...(constraints ?? {})}
        />
        {hydrated ? (
          <button
            type="button"
            className="absolute inset-y-0 end-0 min-w-11 px-4 type-small text-link underline underline-offset-3"
            aria-controls={inputId}
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? "Hide" : "Show"}
            <span className="sr-only"> password</span>
          </button>
        ) : null}
      </div>
    </Field>
  );
}

/** FRONTEND-ONLY MODE: every sign-in form says plainly that accounts are not live yet. */
export function PreviewNote({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="type-small text-text-muted" data-testid="preview-note">
      {children}
    </p>
  );
}
