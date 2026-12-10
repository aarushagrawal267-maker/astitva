/**
 * Badges (§5.8): Label style at 13 px minimum, sentence case, 2 px radius, 4 × 8 px padding, always
 * words (never colour alone). Honesty labels outrank every brand rule; the DEMO badge is <DemoBadge>.
 *
 * - verified: Verified Maker, gold (--accent) text and 1 px outline (link it to the explainer).
 * - outline: Made to Order ("Made in 6–9 weeks"), One of a Kind; --text outline.
 * - edition: Limited Edition ("Edition of M"); --text-muted text and outline.
 * - lamp: any badge inside lamp-light (olive never appears there): --ivory-lime text and outline.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "verified" | "outline" | "edition" | "lamp";

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = "outline", children, className }: BadgeProps) {
  return <span className={cn("badge", `badge-${tone}`, className)}>{children}</span>;
}

/** Filter chip (§5.8): unselected 1 px --line-strong outline; selected gold --action-bg fill, burgundy text. */
export interface ChipProps {
  selected: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

export function Chip({ selected, onClick, children, className }: ChipProps) {
  return (
    <button type="button" className={cn("chip", className)} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
