import { cn } from "@/lib/cn";

/**
 * The test-mode line for bag, checkout and quotes: quiet Small type in --text-muted, never a coloured band
 * (RESTRUCTURE_PLAN §2: the site chrome carries the one preview notice; pages add no ribbons).
 */
export function TestModeBanner({ className }: { className?: string }) {
  return (
    <p role="note" className={cn("type-small text-text-muted", className)}>
      Test mode — no payment will be taken. Orders shown here are demonstrations.
    </p>
  );
}
