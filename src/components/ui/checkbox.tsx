"use client";

import { useId, type ComponentPropsWithoutRef, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/cn";
import { CheckIcon } from "./icons";

export interface CheckboxProps extends Omit<ComponentPropsWithoutRef<"input">, "type"> {
  label: ReactNode;
  /** Shown under the label in --text-muted. */
  hint?: ReactNode;
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
}

/** Native checkbox, 20 px box inside a 44 px row; the whole row is the target. */
export function Checkbox({ label, hint, invalid = false, className, id, ...rest }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? `cb${autoId.replace(/:/g, "")}`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  return (
    <label htmlFor={inputId} className={cn("checkbox", className)}>
      <span className="checkbox-control">
        <input
          {...rest}
          id={inputId}
          type="checkbox"
          className="checkbox-input"
          aria-invalid={invalid || undefined}
          aria-describedby={[hintId, rest["aria-describedby"]].filter(Boolean).join(" ") || undefined}
        />
        <CheckIcon className="checkbox-mark" strokeWidth={2} />
      </span>
      <span>
        <span className="block">{label}</span>
        {hint ? (
          <span id={hintId} className="block type-small text-text-muted">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
}
