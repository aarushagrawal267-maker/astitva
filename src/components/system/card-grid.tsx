/**
 * CardGrid (RESTRUCTURE_PLAN §3): 4 columns at 1280 px and up, 3 at 1024, 2 at 640 and 1 below; piece
 * grids keep 2 columns on mobile (`kind="pieces"`). A real list: each child becomes an <li>.
 */
import { Children, isValidElement, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface CardGridProps {
  children: ReactNode;
  kind?: "default" | "pieces";
  /** Cap the column count (e.g. 3 for three journal items at desktop). */
  max?: 2 | 3 | 4;
  className?: string;
  "aria-label"?: string;
}

export function CardGrid({ children, kind = "default", max = 4, className, ...rest }: CardGridProps) {
  return (
    <ul className={cn("sys-cardgrid", className)} data-kind={kind} data-max={max} {...rest}>
      {Children.toArray(children).map((child, i) => (
        <li key={isValidElement(child) && child.key != null ? child.key : i}>{child}</li>
      ))}
    </ul>
  );
}
