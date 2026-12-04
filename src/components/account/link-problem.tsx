import type { ReactNode } from "react";

/** A token landing opened without a usable token (§3.21): say what happened and the one next step. */
export function LinkProblem({ heading, children, action }: { heading: string; children: ReactNode; action: ReactNode }) {
  return (
    <section aria-labelledby="link-problem-heading" className="grid gap-4 border-t border-accent-line pt-6" data-testid="link-problem">
      <h2 id="link-problem-heading" className="type-h3">
        {heading}
      </h2>
      <p className="type-body max-w-[46ch]">{children}</p>
      <div className="pt-2">{action}</div>
    </section>
  );
}
