import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cn } from "@/lib/cn";

export type ContainerWidth = "text" | "content" | "wide" | "full";

type ContainerProps<T extends ElementType> = {
  as?: T;
  /** text: 66ch track; content: 1280 px; wide: 1600 px (Atlas); full: full-bleed photography only. */
  width?: ContainerWidth;
  /** Lay children on the 4 / 8 / 12-column house grid (§5.4). */
  grid?: boolean;
} & Omit<ComponentPropsWithoutRef<T>, "as">;

const widthClass: Record<ContainerWidth, string> = {
  text: "container-text",
  content: "container-content",
  wide: "container-wide",
  full: "container-full",
};

/** Page container with the §5.4 margins (safe-area aware). */
export function Container<T extends ElementType = "div">({ as, width = "content", grid = false, className, ...rest }: ContainerProps<T>) {
  const Tag: ElementType = as ?? "div";
  return <Tag className={cn(widthClass[width], grid && "grid-house", className)} {...rest} />;
}
