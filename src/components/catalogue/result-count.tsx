"use client";
import { useEffect, useRef } from "react";

/**
 * "[n] pieces shown" (§3.3.2): when the mode or the filter set changes, focus moves here and the
 * count is announced. The first render never steals focus.
 */
export function ResultCount({ shown, total, modeKey }: { shown: number; total: number; modeKey: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    ref.current?.focus();
  }, [modeKey]);
  const text = total === shown ? `${total} ${total === 1 ? "piece" : "pieces"} shown` : `Showing ${shown} of ${total}`;
  return (
    <p ref={ref} tabIndex={-1} className="cat-count" aria-live="polite" id="result-count">
      {text}
    </p>
  );
}
