import type { ReactNode } from "react";

export interface DetailItem {
  label: ReactNode;
  value: ReactNode;
}

/** Label / value pairs for detail panels (§15.5). Empty values render an explicit dash for screen readers too. */
export function DetailList({ items, className }: { items: readonly DetailItem[]; className?: string }) {
  return (
    <dl className={className ? `admin-dl ${className}` : "admin-dl"}>
      {items.map((item, index) => (
        <div key={index} className="contents">
          <dt>{item.label}</dt>
          <dd>{item.value ?? <span className="admin-muted">Not set</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
