import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

export interface SkeletonProps {
  /** Final geometry: give it the real size via className (for example `aspect-[4/5] w-full`). */
  className?: string;
  /** Delay before the block appears; 300 ms by default (§6.10). */
  delayMs?: number;
}

/**
 * A flat --sandstone-tint block at final geometry, shown only after 300 ms: no spinner, no shimmer.
 * Live-data surfaces only (search, bag, account, making journal). The container sets aria-busy, and
 * keeps the skeleton at least 400 ms once shown so it does not flash.
 */
export function Skeleton({ className, delayMs = 300 }: SkeletonProps) {
  const style = delayMs === 300 ? undefined : ({ "--skeleton-delay": `${delayMs}ms` } as CSSProperties);
  return <span aria-hidden="true" className={cn("skeleton", className)} style={style} />;
}
