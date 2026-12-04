import { formatMoney } from "@/lib/money";
import type { Money } from "@/content/types";
import { cn } from "@/lib/cn";

/** Price display (§5B.6): "From ₹48,000" in tabular figures, server-rendered. */
export function Price({ value, from = true, className }: { value: Money; from?: boolean; className?: string }) {
  return (
    <span className={cn("cat-price", className)} data-cur={value.currency}>
      {from ? "From " : ""}
      {formatMoney(value)}
    </span>
  );
}
