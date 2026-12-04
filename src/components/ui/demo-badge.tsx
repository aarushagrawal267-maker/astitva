/**
 * Demonstration labelling, restyled for the one rule in RESTRUCTURE_PLAN §2 (see
 * src/components/system/demo.tsx, which holds the policy and the components new code should use).
 *
 * - DemoBadge `inline`: a quiet "Demonstration" word in caption type, no pill. New code uses it only
 *   next to a piece or maker title (prefer <DemoLabel /> from the system).
 * - DemoBadge `overlay`: renders nothing. No pill sits on an image; plates carry a caption instead.
 * - DemoRibbon and PreviewEnvironmentStrip: render nothing. The site chrome shows the single preview
 *   notice under the header on every page. Kept as no-ops so existing imports keep compiling until the
 *   pages are refactored.
 */
import { cn } from "@/lib/cn";

export interface DemoBadgeProps {
  /** inline: beside a title. overlay: no longer rendered (no pills on images). */
  placement?: "inline" | "overlay";
  /** Accepted for compatibility; the visible word is always "Demonstration". */
  label?: "Demo" | "Demonstration";
  className?: string;
}

export function DemoBadge({ placement = "inline", className }: DemoBadgeProps) {
  if (placement === "overlay") return null;
  return (
    <span className={cn("badge-demo", className)} data-placement={placement} data-demo-badge="">
      Demonstration
    </span>
  );
}

/** Retired: the site-wide preview notice replaces per-page ribbons. */
export function DemoRibbon(_props: { className?: string }) {
  void _props;
  return null;
}

/** Retired: the site-wide preview notice under the header replaces the environment bar. */
export function PreviewEnvironmentStrip() {
  return null;
}
