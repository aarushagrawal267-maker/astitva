import type { ReactNode } from "react";

export interface PageHeaderProps {
  title: ReactNode;
  /** One line under the title: what the screen is for, or the record's identifier. */
  description?: ReactNode;
  /** Status pills beside the title (detail pages, §15.5). */
  status?: ReactNode;
  /** Primary actions, right-aligned on wide screens. */
  actions?: ReactNode;
}

/** Header used by every admin screen: one H1, optional pills and actions (§15.5). */
export function PageHeader({ title, description, status, actions }: PageHeaderProps) {
  return (
    <header className="admin-page-header">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="admin-page-title">{title}</h1>
          {status}
        </div>
        {description ? <p className="admin-muted mt-1">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export interface SectionProps {
  title: ReactNode;
  id?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A titled block within a page (H2). */
export function Section({ title, id, actions, children, className }: SectionProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section aria-labelledby={headingId} className={className ?? "mt-8"}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="admin-section-title">
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
