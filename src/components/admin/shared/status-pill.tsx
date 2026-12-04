import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type PillTone = "neutral" | "success" | "danger" | "warning" | "accent" | "muted";

export interface StatusPillProps {
  tone?: PillTone;
  children: ReactNode;
  className?: string;
}

/** A status pill for list rows and detail headers (§15.5). Colour is never the only signal: the text names the state. */
export function StatusPill({ tone = "neutral", children, className }: StatusPillProps) {
  return (
    <span className={cn("admin-pill", className)} data-tone={tone === "neutral" ? undefined : tone}>
      {children}
    </span>
  );
}

/** Maps common workflow states to tones so every module colours them the same way. */
export function toneForStatus(status: string): PillTone {
  switch (status.toUpperCase()) {
    case "ACTIVE":
    case "APPROVED":
    case "PUBLISHED":
    case "READY":
    case "PASS":
    case "PAID":
    case "DONE":
    case "LIVE":
    case "COMPLETED":
      return "success";
    case "PENDING":
    case "SUBMITTED":
    case "SCHEDULED":
    case "PROCESSING":
    case "DRAFT":
    case "IN_PROGRESS":
      return "warning";
    case "REJECTED":
    case "FAILED":
    case "FAIL":
    case "DEAD":
    case "REVOKED":
    case "SUSPENDED":
    case "DENIED":
      return "danger";
    case "EXPIRED":
    case "CANCELLED":
    case "RETIRED":
    case "INACTIVE":
      return "muted";
    default:
      return "neutral";
  }
}
