"use client";

import { useEffect } from "react";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * j / k move through the rows of a table, Enter opens the row's first link (§15.1). Renders
 * nothing; the table works fully without it. Disabled while typing or when a dialog is open.
 */
export function TableKeyboardNav({ tableId }: { tableId: string }) {
  useEffect(() => {
    let index = -1;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (document.querySelector("[role='dialog']")) return;
      const table = document.getElementById(tableId);
      if (!table) return;
      const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>("tbody tr[data-row]"));
      if (rows.length === 0) return;
      if (event.key === "j" || event.key === "k") {
        event.preventDefault();
        index = event.key === "j" ? Math.min(rows.length - 1, index + 1) : Math.max(0, index - 1);
        rows.forEach((row, i) => {
          if (i === index) row.setAttribute("data-active", "true");
          else row.removeAttribute("data-active");
        });
        const row = rows[index];
        if (!row) return;
        const focusable = row.querySelector<HTMLElement>("a[href], button:not([disabled])");
        if (focusable) focusable.focus({ preventScroll: false });
        else row.scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter" && index >= 0) {
        const link = rows[index]?.querySelector<HTMLAnchorElement>("a[href]");
        if (link && document.activeElement === document.body) link.click();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [tableId]);
  return null;
}
