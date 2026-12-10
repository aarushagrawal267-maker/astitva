/**
 * NumberedList: a sequence read top to bottom, as the stages of a craft or the habits of care. Each row
 * is a hairline, a tabular numeral and one line in the serif Card title, with optional detail under it.
 * Sits in the main column of a Split.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface NumberedItem {
  key: string;
  title: ReactNode;
  detail?: ReactNode;
}

export function NumberedList({ items, className, "aria-label": ariaLabel }: { items: NumberedItem[]; className?: string; "aria-label"?: string }) {
  return (
    <ol className={cn("m-0 list-none border-b border-line p-0", className)} aria-label={ariaLabel}>
      {items.map((item, i) => (
        <li key={item.key} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 border-t border-line py-6 lg:grid-cols-[4rem_minmax(0,1fr)] lg:py-7">
          <span aria-hidden="true" className="type-label pt-1 text-accent tabular-nums">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div>
            <p className="m-0 type-card-title text-balance text-text">{item.title}</p>
            {item.detail ? <div className="mt-3 type-body text-text-muted">{item.detail}</div> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
