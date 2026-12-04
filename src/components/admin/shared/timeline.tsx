import type { ReactNode } from "react";

export interface TimelineEntry {
  id: string;
  at: Date;
  /** e.g. "Audit", "Status", "Provenance", "Notification" (§15.5 merged timeline). */
  source?: string;
  title: ReactNode;
  detail?: ReactNode;
  actor?: ReactNode;
}

const timeFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

/** The detail-page timeline merging status history, provenance, notifications and audit entries (§15.5). Newest first. */
export function Timeline({ entries, label = "Timeline" }: { entries: readonly TimelineEntry[]; label?: string }) {
  const sorted = [...entries].sort((a, b) => b.at.getTime() - a.at.getTime());
  if (sorted.length === 0) return <p className="admin-muted">No events yet.</p>;
  return (
    <ol className="admin-timeline" aria-label={label}>
      {sorted.map((entry) => (
        <li key={entry.id}>
          <p>
            <span className="font-medium">{entry.title}</span>
            {entry.source ? <span className="admin-muted"> · {entry.source}</span> : null}
          </p>
          <p className="admin-muted">
            <time dateTime={entry.at.toISOString()}>{timeFormat.format(entry.at)}</time>
            {entry.actor ? <> · {entry.actor}</> : null}
          </p>
          {entry.detail ? <div className="mt-1">{entry.detail}</div> : null}
        </li>
      ))}
    </ol>
  );
}

/** Formats a timestamp for admin tables in IST with the zone named. */
export function AdminTime({ value }: { value: Date | string | null | undefined }) {
  if (!value) return <span className="admin-muted">—</span>;
  const date = typeof value === "string" ? new Date(value) : value;
  return (
    <time dateTime={date.toISOString()} title={date.toISOString()}>
      {timeFormat.format(date)}
    </time>
  );
}
