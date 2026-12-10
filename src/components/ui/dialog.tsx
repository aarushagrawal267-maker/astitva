"use client";

/**
 * House Dialog on Radix (§6.7: feature components never import Radix directly). --surface-raised panel
 * (raised burgundy) with a 1 px --line-strong border, no radius or shadow; opens with `ui` (opacity + 8 px), closes with
 * `exit`; under Calm it is a 120 ms fade. Focus is trapped and restored by Radix; Esc closes.
 */
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CloseIcon } from "./icons";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export interface DialogContentProps extends Omit<ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, "title"> {
  /** Required: every dialog has a visible title (H2 styling, rendered as the dialog's accessible name). */
  title: ReactNode;
  description?: ReactNode;
  /** Visible "Close" label beside the icon (default) or icon-only with an accessible name. */
  closeLabel?: string;
  hideCloseText?: boolean;
}

export function DialogContent({ title, description, closeLabel = "Close", hideCloseText = false, className, children, ...rest }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="overlay" />
      <DialogPrimitive.Content className={cn("dialog", className)} {...(description ? {} : { "aria-describedby": undefined })} {...rest}>
        <div className="mb-6 flex items-start justify-between gap-6">
          <DialogPrimitive.Title className="type-h3 text-heading">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Close className="btn btn-text -my-2 shrink-0 gap-2 text-text no-underline">
            <CloseIcon />
            <span className={hideCloseText ? "sr-only" : undefined}>{closeLabel}</span>
          </DialogPrimitive.Close>
        </div>
        {description ? <DialogPrimitive.Description className="type-body mb-6 text-text-muted">{description}</DialogPrimitive.Description> : null}
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
