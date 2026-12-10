import { Slot } from "@radix-ui/react-slot";
import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "text";
export type ButtonSize = "default" | "tall";

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  className?: string | undefined;
}

/** Class names for the house button (§5.8); use on <a> or Link when a link must look like a button. */
export function buttonClasses({ variant = "primary", className }: ButtonStyleOptions = {}): string {
  return cn("btn", `btn-${variant}`, className);
}

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  /**
   * primary: one per view, gold --action-bg fill with burgundy text. secondary: 1 px gold outline. quiet: over media only
   * (1 px --ivory-lime outline, fills on hover). text: an underlined text button.
   */
  variant?: ButtonVariant;
  /** default 48 px; tall 56 px (checkout). Every button is at least 44 × 44 px. */
  size?: ButtonSize;
  /** Full inline size. */
  block?: boolean;
  /** Pending state without a spinner: the label changes and aria-busy is set (§5B.15 no spinners). */
  pending?: boolean;
  pendingLabel?: ReactNode;
  /** Render the child element (for example a Link) with button styling. */
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = "primary",
  size = "default",
  block = false,
  pending = false,
  pendingLabel,
  asChild = false,
  className,
  children,
  type,
  disabled,
  onClick,
  ...rest
}: ButtonProps) {
  const classes = buttonClasses({ variant, className });
  const shared = {
    className: classes,
    "data-size": size === "tall" ? "tall" : undefined,
    "data-block": block ? "" : undefined,
  };
  if (asChild) {
    return (
      <Slot {...shared} {...rest}>
        {children}
      </Slot>
    );
  }
  // While pending the button stays focusable (aria-disabled) but inert: it becomes a plain button with
  // no handler, so it cannot submit its form again. No function is created here, so a pending Button
  // can also be rendered by a Server Component.
  return (
    <button
      {...shared}
      {...rest}
      type={pending ? "button" : (type ?? "button")}
      disabled={disabled}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      onClick={pending ? undefined : onClick}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
