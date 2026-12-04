/**
 * Split: the two-part composition on the 12-column grid. `aside` takes columns 1–5 (a heading, a
 * label, a quote); the main content takes columns 7–12. Stacks below 1024 px, aside first.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Split({ aside, children, className }: { aside: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("sys-split", className)}>
      <div className="sys-split__aside">{aside}</div>
      <div className="sys-split__main">{children}</div>
    </div>
  );
}
