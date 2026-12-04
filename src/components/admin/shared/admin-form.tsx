"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field, type FieldProps } from "@/components/ui/field";
import { AdminAlert } from "./alert";
import type { AdminAction, AdminFormState } from "./form-state";
import { StepUpDialog } from "./step-up";

const FormStateContext = createContext<AdminFormState | null>(null);

/** The latest state of the enclosing <AdminForm>. */
export function useAdminFormState<R = unknown>(): AdminFormState<R> | null {
  return useContext(FormStateContext) as AdminFormState<R> | null;
}

export interface ConfirmSpec {
  title: string;
  /** What will happen: the transition, side effects (emails sent, approvals requested) (§15.5). */
  description: ReactNode;
  confirmLabel?: string;
}

export interface AdminFormProps<R> {
  action: AdminAction<R>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string | undefined;
  submitVariant?: ButtonVariant | undefined;
  /** Ask before submitting (destructive, money-moving or approval actions, §15.1). */
  confirm?: ConfirmSpec | undefined;
  /** Clear the inputs after a successful submission. */
  resetOnSuccess?: boolean | undefined;
  className?: string | undefined;
  /** Accessible name for the form. */
  "aria-label"?: string | undefined;
  encType?: "multipart/form-data" | undefined;
  /** Hide the success message (when the page itself shows the outcome). */
  quietSuccess?: boolean | undefined;
  /** Extra content after the submit button (e.g. secondary links). */
  footer?: ReactNode;
  /**
   * Rendered under the form after success with the action's result (client callers only: a
   * function cannot cross from a Server Component).
   */
  resultSlot?: (state: AdminFormState<R>) => ReactNode;
}

/**
 * Wraps an admin Server Action with `useActionState`: field errors flow to <AdminField>, a
 * STEP_UP_REQUIRED answer opens the inline TOTP prompt and re-submits once verified (§10.4), and an
 * optional confirmation dialog states the consequences first (§15.5). Works as a plain form post
 * before hydration.
 */
export function AdminForm<R>({
  action,
  children,
  submitLabel,
  pendingLabel,
  submitVariant = "primary",
  confirm,
  resetOnSuccess = false,
  className,
  encType,
  quietSuccess = false,
  footer,
  resultSlot,
  ...rest
}: AdminFormProps<R>) {
  const [state, formAction, pending] = useActionState<AdminFormState<R>, FormData>(action, { status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const confirmedRef = useRef(false);
  // Open the step-up dialog once per new action result (adjusting state during render, not in an effect).
  const [stepUpHandled, setStepUpHandled] = useState(state);
  if (state !== stepUpHandled) {
    setStepUpHandled(state);
    if (state.status === "error" && state.code === "STEP_UP_REQUIRED") setStepUpOpen(true);
  }
  // Resetting the form touches the DOM, so it stays an effect.
  const lastReset = useRef(state);
  useEffect(() => {
    if (state === lastReset.current) return;
    lastReset.current = state;
    if (state.status === "success" && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  const submitNow = () => {
    confirmedRef.current = true;
    formRef.current?.requestSubmit();
  };

  return (
    <FormStateContext.Provider value={state as AdminFormState}>
      <form
        ref={formRef}
        action={formAction}
        className={className ?? "grid gap-4"}
        aria-label={rest["aria-label"]}
        encType={encType}
        noValidate={false}
        onSubmit={(event) => {
          if (confirm && !confirmedRef.current) {
            event.preventDefault();
            if (formRef.current?.reportValidity() !== false) setConfirmOpen(true);
            return;
          }
          confirmedRef.current = false;
        }}
      >
        {children}
        <FormMessage state={state} quietSuccess={quietSuccess} />
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton variant={submitVariant} pending={pending} pendingLabel={pendingLabel}>
            {submitLabel}
          </SubmitButton>
          {footer}
        </div>
      </form>
      {resultSlot && state.status === "success" ? resultSlot(state) : null}
      {confirm ? (
        <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <DialogContent title={confirm.title} description={typeof confirm.description === "string" ? confirm.description : undefined}>
            {typeof confirm.description === "string" ? null : <div className="mb-6">{confirm.description}</div>}
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                onClick={() => {
                  setConfirmOpen(false);
                  submitNow();
                }}
              >
                {confirm.confirmLabel ?? submitLabel}
              </Button>
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
      <StepUpDialog
        open={stepUpOpen}
        onOpenChange={setStepUpOpen}
        onVerified={() => {
          setStepUpOpen(false);
          submitNow();
        }}
      />
    </FormStateContext.Provider>
  );
}

function SubmitButton({
  children,
  pending,
  pendingLabel,
  variant,
}: {
  children: ReactNode;
  pending: boolean;
  pendingLabel: string | undefined;
  variant: ButtonVariant;
}) {
  const status = useFormStatus();
  const busy = pending || status.pending;
  return (
    <Button type="submit" variant={variant} pending={busy} pendingLabel={pendingLabel ?? "Working…"}>
      {children}
    </Button>
  );
}

/** Success or error message for a form state; errors are announced. */
export function FormMessage({ state, quietSuccess = false }: { state: AdminFormState<unknown>; quietSuccess?: boolean }) {
  if (state.status === "error" && state.code !== "STEP_UP_REQUIRED") {
    return <AdminAlert tone="error">{state.message ?? "That did not work. Check the fields and try again."}</AdminAlert>;
  }
  if (state.status === "error" && state.code === "STEP_UP_REQUIRED") {
    return <AdminAlert tone="info">Confirm it is you with a fresh authenticator code to continue.</AdminAlert>;
  }
  if (state.status === "success" && !quietSuccess) {
    return <AdminAlert tone="success">{state.message ?? "Saved."}</AdminAlert>;
  }
  return null;
}

/** A labelled field that shows the enclosing form's server-side errors for `name`. */
export function AdminField({ name, error, ...props }: Omit<FieldProps, "error"> & { name: string; error?: string | readonly string[] }) {
  const state = useAdminFormState();
  const serverErrors = state?.status === "error" ? state.fieldErrors?.[name] : undefined;
  return <Field {...props} error={serverErrors ?? error} />;
}
