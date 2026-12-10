"use client";

import type { ComponentPropsWithoutRef, Ref } from "react";
import { cn } from "@/lib/cn";
import { useFieldControl } from "./field";

export interface InputProps extends ComponentPropsWithoutRef<"input"> {
  ref?: Ref<HTMLInputElement>;
}

/** Text input: --field-bg fill (deep burgundy), cream text, 1 px --field-border, gold focus ring, 48 px (§5.8). Use inside <Field>. */
export function Input({ className, id, required, type = "text", ...rest }: InputProps) {
  const field = useFieldControl({ id, required, "aria-describedby": rest["aria-describedby"], "aria-invalid": rest["aria-invalid"] });
  return <input type={type} {...rest} {...field} className={cn("input", className)} />;
}

export interface TextareaProps extends ComponentPropsWithoutRef<"textarea"> {
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({ className, id, required, ...rest }: TextareaProps) {
  const field = useFieldControl({ id, required, "aria-describedby": rest["aria-describedby"], "aria-invalid": rest["aria-invalid"] });
  return <textarea {...rest} {...field} className={cn("input", className)} />;
}
