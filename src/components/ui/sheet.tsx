"use client";

/**
 * House Sheet: a Radix Dialog anchored to an edge (menus, filters, viewing preferences). Slides with the
 * `sheet` token (360 ms, --ease-out) and closes with `exit`; under Calm it becomes a 120 ms fade.
 * No gesture library; bottom sheets cap at 92svh and pad the safe area.
 */
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CloseIcon } from "./icons";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

export type SheetSide = "right" | "left" | "bottom";

export interface SheetContentProps extends Omit<ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, "title"> {
  title: ReactNode;
  description?: ReactNode;
  side?: SheetSide;
  closeLabel?: string;
}

export function SheetContent({ title, description, side = "right", closeLabel = "Close", className, children, ...rest }: SheetContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="overlay" />
      <DialogPrimitive.Content
        className={cn("sheet", className)}
        data-side={side}
        {...(description ? {} : { "aria-describedby": undefined })}
        {...rest}
      >
        <div className="mb-8 flex items-start justify-between gap-6">
          <DialogPrimitive.Title className="type-h3 text-heading">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Close className="btn btn-text -my-2 shrink-0 gap-2 text-text no-underline">
            <CloseIcon />
            <span>{closeLabel}</span>
          </DialogPrimitive.Close>
        </div>
        {description ? <DialogPrimitive.Description className="type-small mb-6 text-text-muted">{description}</DialogPrimitive.Description> : null}
        <div className="flex-1">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
