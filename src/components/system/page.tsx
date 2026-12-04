/**
 * Page: the one content wrapper (RESTRUCTURE_PLAN §3). Max width 1440 px; side margins 24 (mobile) /
 * 48 (tablet) / 80 px (desktop); optional 12-column grid (8 on tablet, 4 on mobile) with a 24 px gutter.
 * The header and footer use the same wrapper, so every edge on the site lines up.
 */
import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cn } from "@/lib/cn";

type PageProps<T extends ElementType> = {
  as?: T;
  /** Lay children on the 12-column grid (use `.sys-span-*` or Tailwind `col-span-*` on children). */
  grid?: boolean;
} & Omit<ComponentPropsWithoutRef<T>, "as">;

export function Page<T extends ElementType = "div">({ as, grid = false, className, ...rest }: PageProps<T>) {
  const Tag: ElementType = as ?? "div";
  return <Tag className={cn("sys-page", grid && "sys-grid", className)} {...rest} />;
}
