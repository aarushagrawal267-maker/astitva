/**
 * Honesty labels for demonstration content (§4.10, §5.8). Quiet but never hidden: a small
 * hairline tag with a marigold dot in both lights, never hidden by a theme, always announced as "Demonstration content".
 * Every UI component that renders a content entity must accept `isDemo` and render <DemoBadge>.
 */
import { cn } from "@/lib/cn";

export interface DemoBadgeProps {
  /** inline: beside the name. overlay: inside the image or viewer corner (parent must be positioned). */
  placement?: "inline" | "overlay";
  /** Visible text. "Demo" by default; "Demonstration" where space allows. */
  label?: "Demo" | "Demonstration";
  className?: string;
}

export function DemoBadge({ placement = "inline", label = "Demo", className }: DemoBadgeProps) {
  return (
    <span className={cn("badge badge-demo", className)} data-placement={placement} data-demo-badge="">
      <span aria-hidden="true">{label}</span>
      <span className="sr-only">Demonstration content</span>
    </span>
  );
}

/** Page-level strip, rendered whenever any demo entity is on the page (§4.10). */
export function DemoRibbon({ className }: { className?: string }) {
  return (
    <p className={cn("demo-strip", className)} role="note" data-demo-ribbon="">
      This page includes demonstration content
    </p>
  );
}

/** Permanent strip in every non-production environment (§4.10). Rendered by the root layout. */
export function PreviewEnvironmentStrip() {
  return (
    <p className="preview-strip" role="note" data-preview-strip="">
      Preview environment
    </p>
  );
}
