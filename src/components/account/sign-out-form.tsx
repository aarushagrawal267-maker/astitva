"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { logoutAction } from "@/server/actions/auth";
import { cn } from "@/lib/cn";
import { IDLE_STATE } from "./use-auth-form";

function SignOutButton({ className }: { className?: string | undefined }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={cn("btn btn-text", className)}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      data-testid="sign-out"
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}

/** Sign out is a POST (no state-changing GET, §10.6); it works without JavaScript. */
export function SignOutForm({ className }: { className?: string }) {
  const [state, formAction] = useActionState(logoutAction, IDLE_STATE);
  return (
    <form action={formAction} className={className}>
      <SignOutButton />
      {state.status === "error" && state.message ? (
        <p role="alert" className="type-small text-error">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
