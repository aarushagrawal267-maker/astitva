import type { ComponentPropsWithoutRef, ElementType } from "react";

type VisuallyHiddenProps<T extends ElementType> = { as?: T } & Omit<ComponentPropsWithoutRef<T>, "as">;

/** Text for assistive technology only. Use `focusable` content (skip links) with `.not-sr-only` on focus instead. */
export function VisuallyHidden<T extends ElementType = "span">({ as, className, ...rest }: VisuallyHiddenProps<T>) {
  const Tag: ElementType = as ?? "span";
  return <Tag className={className ? `sr-only ${className}` : "sr-only"} {...rest} />;
}
