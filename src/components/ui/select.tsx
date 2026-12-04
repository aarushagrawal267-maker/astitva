"use client";

import type { ComponentPropsWithoutRef, Ref } from "react";
import { cn } from "@/lib/cn";
import { useFieldControl } from "./field";
import { ChevronDownIcon } from "./icons";

export interface SelectProps extends ComponentPropsWithoutRef<"select"> {
  ref?: Ref<HTMLSelectElement>;
}

/** Native select (best keyboard and mobile behaviour), styled to the input language. Use inside <Field>. */
export function Select({ className, id, required, children, ...rest }: SelectProps) {
  const field = useFieldControl({ id, required, "aria-describedby": rest["aria-describedby"], "aria-invalid": rest["aria-invalid"] });
  return (
    <div className="select-wrap">
      <select {...rest} {...field} className={cn("select", className)}>
        {children}
      </select>
      <ChevronDownIcon />
    </div>
  );
}
