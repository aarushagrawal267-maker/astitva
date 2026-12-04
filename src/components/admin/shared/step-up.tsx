"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminStepUpAction } from "@/server/actions/admin";
import type { AdminFormState } from "./form-state";

export interface StepUpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the fresh TOTP has been accepted; the caller re-submits its action. */
  onVerified: () => void;
}

/**
 * Inline step-up re-authentication (§10.4): a fresh authenticator code within the last 5 minutes is
 * required before sensitive actions. The server answers STEP_UP_REQUIRED; this prompts and retries.
 */
export function StepUpDialog({ open, onOpenChange, onVerified }: StepUpDialogProps) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(adminStepUpAction, { status: "idle" });
  const handled = useRef<AdminFormState | null>(null);

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.status === "success") onVerified();
  }, [state, onVerified]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Confirm it is you"
        description="This action needs a fresh code from your authenticator app. Codes change every 30 seconds."
      >
        <form action={action} className="grid gap-4" aria-label="Step-up verification">
          <Field
            label="Authenticator code"
            hint="6 digits"
            error={state.status === "error" ? (state.fieldErrors?.["code"] ?? state.message) : undefined}
          >
            <Input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              // eslint-disable-next-line jsx-a11y/no-autofocus -- the dialog exists only to take this code
              autoFocus
            />
          </Field>
          <div className="flex gap-3">
            <Button type="submit" pending={pending} pendingLabel="Checking…">
              Verify and continue
            </Button>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
