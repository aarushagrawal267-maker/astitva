"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { PREVIEW_LABEL } from "./preview-actions";

/**
 * What replaces a form once the house has sent an email (register, forgot password) or finished a
 * step. Focus moves to the heading so the change is announced; no ceremony, no icon (§5B.17 voice).
 */
export function SentNotice({ heading, children, action }: { heading: string; children: ReactNode; action?: ReactNode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <section aria-labelledby="sent-notice-heading" className="grid gap-4 border-t border-accent-line pt-6" data-testid="sent-notice">
      <p className="type-label" data-testid="preview-label">
        {PREVIEW_LABEL}
      </p>
      <h2 id="sent-notice-heading" ref={headingRef} tabIndex={-1} className="type-h3 outline-offset-4">
        {heading}
      </h2>
      <p className="type-body max-w-[46ch]">{children}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </section>
  );
}
