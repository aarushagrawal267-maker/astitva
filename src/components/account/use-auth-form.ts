"use client";

import { startTransition, useActionState, useEffect, useId, useState, useSyncExternalStore, type FormEvent } from "react";
import type { FormState } from "@/server/actions/form-state";
import { hasErrors, type FieldErrors } from "./validation";

export type AuthAction = (prev: FormState, formData: FormData) => Promise<FormState>;

export const IDLE_STATE: FormState = { status: "idle" };

const noopSubscribe = () => () => {};

/** True once React has hydrated; false in the server HTML, so the no-JS form keeps native validation. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

interface TurnstileApi {
  reset: (widgetId?: string) => void;
}

/** A Turnstile token is single-use: after any failed submit, the widget in this form fetches a new one. */
function resetTurnstile(form: HTMLFormElement): void {
  const api = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
  const widget = form.querySelector<HTMLElement>("[data-turnstile-id]");
  const id = widget?.dataset["turnstileId"];
  if (api && id) api.reset(id);
}

function focusFirstInvalid(form: HTMLFormElement, errors: FieldErrors): boolean {
  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement)) continue;
    if (element.type === "hidden") continue;
    if ((errors[element.name]?.length ?? 0) > 0) {
      element.focus();
      return true;
    }
  }
  return false;
}

/**
 * One wiring for every account form (§6.4):
 * - `action={formAction}` on a real <form>, so the form posts without JavaScript (React renders the
 *   returned FormState into the page);
 * - with JavaScript, `onSubmit` runs the client checks first, then dispatches the same Server Action in a
 *   transition. Dispatching ourselves also stops React from clearing the fields after a failed attempt;
 * - after an error, focus moves to the first invalid field, or to the form message.
 */
export function useAuthForm(action: AuthAction, validate: (form: FormData) => FieldErrors) {
  const [state, formAction] = useActionState(action, IDLE_STATE);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const hydrated = useHydrated();
  const formId = `af${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const messageId = `${formId}-message`;

  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement) || state.status !== "error") return;
    resetTurnstile(form);
    if (state.fieldErrors && focusFirstInvalid(form, state.fieldErrors)) return;
    document.getElementById(messageId)?.focus();
  }, [state, formId, messageId]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const errors = validate(data);
    if (hasErrors(errors)) {
      setClientErrors(errors);
      focusFirstInvalid(form, errors);
      return;
    }
    setClientErrors(null);
    startTransition(() => formAction(data));
  }

  const fieldErrors: FieldErrors = clientErrors ?? state.fieldErrors ?? {};
  // A form-level message only from the server; client checks speak at the field.
  const message = clientErrors ? undefined : state.message;

  return {
    state,
    fieldErrors,
    message,
    messageId,
    errorFor: (name: string): string[] | undefined => fieldErrors[name],
    formProps: {
      id: formId,
      action: formAction,
      onSubmit,
      // Native validation without JavaScript; our own inline messages with it.
      noValidate: hydrated,
    },
  };
}
