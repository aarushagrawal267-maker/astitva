"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AlertIcon } from "./icons";

interface FieldContextValue {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

/** Wiring for a control rendered inside <Field>: id, aria-describedby, aria-invalid, required. */
export function useFieldControl(props: {
  id?: string | undefined;
  "aria-describedby"?: string | undefined;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling" | undefined;
  required?: boolean | undefined;
}) {
  const field = useContext(FieldContext);
  const describedBy = [field?.describedBy, props["aria-describedby"]].filter(Boolean).join(" ") || undefined;
  return {
    id: props.id ?? field?.id,
    "aria-describedby": describedBy,
    "aria-invalid": field?.invalid ? (true as const) : props["aria-invalid"],
    required: props.required ?? field?.required,
  };
}

export interface FieldProps {
  /** Always visible above the control; never a placeholder (§5.8). */
  label: ReactNode;
  /** Help text under the control, in --text-muted. */
  hint?: ReactNode;
  /** Error messages; shown under the control in --error with an icon and announced politely. */
  error?: string | readonly string[] | undefined;
  required?: boolean;
  /** Marks the label "(optional)" instead of marking required fields. */
  optional?: boolean;
  id?: string;
  className?: string;
  /**
   * Whether the error region is a polite live region (default true). Forms with an error summary that
   * takes focus on submit pass `false` until the first submit, so the errors that submit reveals are
   * read once (by the summary), and later corrections are still announced (§5.12).
   */
  live?: boolean;
  children: ReactNode;
}

/**
 * A labelled form field. Controls inside (Input, Textarea, Select) pick up the id and descriptions
 * from context. Errors render into an always-present polite live region so they are announced
 * (§5.12), and the control keeps its value. Pass `live={false}` to keep that region quiet (see `live`).
 */
export function Field({ label, hint, error, required = false, optional = false, id, className, live = true, children }: FieldProps) {
  const autoId = useId();
  const controlId = id ?? `field${autoId.replace(/:/g, "")}`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = `${controlId}-error`;
  const errors = (typeof error === "string" ? [error] : (error ?? [])).filter((e) => e.length > 0);
  const invalid = errors.length > 0;
  const describedBy = [hintId, invalid ? errorId : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <FieldContext.Provider value={{ id: controlId, describedBy, invalid, required }}>
      <div className={cn("field", className)}>
        <label htmlFor={controlId} className="field-label">
          {label}
          {optional ? <span className="font-normal text-text-muted"> (optional)</span> : null}
        </label>
        {children}
        {hint ? (
          <p id={hintId} className="field-hint">
            {hint}
          </p>
        ) : null}
        <div id={errorId} {...(live ? { "aria-live": "polite" as const, "aria-atomic": true } : {})}>
          {errors.map((message) => (
            <p key={message} className="field-error">
              <AlertIcon />
              <span>{message}</span>
            </p>
          ))}
        </div>
      </div>
    </FieldContext.Provider>
  );
}
