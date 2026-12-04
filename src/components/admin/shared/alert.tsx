import type { ReactNode } from "react";
import { AlertIcon, CheckIcon, InfoIcon } from "@/components/ui/icons";

export type AlertTone = "info" | "error" | "success";

/** An inline message block. Errors use role="alert"; others are polite status messages. */
export function AdminAlert({ tone = "info", title, children }: { tone?: AlertTone; title?: ReactNode; children?: ReactNode }) {
  const Icon = tone === "error" ? AlertIcon : tone === "success" ? CheckIcon : InfoIcon;
  return (
    <div className="admin-alert" data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      <Icon aria-hidden="true" />
      <div>
        {title ? <p className="font-medium">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}

/** Shown when a list or panel has nothing to show; says why and what to do next. */
export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="admin-panel text-center">
      <p className="font-medium">{title}</p>
      {children ? <div className="admin-muted mt-1">{children}</div> : null}
    </div>
  );
}
