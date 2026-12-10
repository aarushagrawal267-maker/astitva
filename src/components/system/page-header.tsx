/**
 * PageHeader: the only page top (RESTRUCTURE_PLAN §3), on every page except Home and the Viewing Room's
 * room view.
 *
 * - Breadcrumb (Small, --text-muted), except on top-level pages (omit `breadcrumb`).
 * - Label (craft or section), then the H1 (serif, H1 scale).
 * - Optional standfirst: one paragraph, Body L, max 60ch.
 * - Optional image plate (4:5), right-aligned on desktop only.
 * - Fixed spacing: 64 px top / 48 px bottom on desktop, 40 / 32 on mobile, and a hairline below.
 */
import NextLink from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Page } from "./page";
import { Plate, type PlateProps } from "./plate";

export interface Crumb {
  label: string;
  href: string;
}

export interface PageHeaderProps {
  title: ReactNode;
  /** Section or craft label above the H1. */
  label?: ReactNode;
  standfirst?: ReactNode;
  /** Ancestors only; the current page is added from `title` when it is a string. Omit on top-level pages. */
  breadcrumb?: Crumb[];
  /** Its own small line directly under the H1 (inside it), e.g. <DemoLabel /> on piece and maker pages. */
  titleAside?: ReactNode;
  /** Desktop-only plate on the right (4:5). */
  plate?: Omit<PlateProps, "aspect">;
  /** One row under the standfirst: at most one primary Button, otherwise TextLinks. */
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, label, standfirst, breadcrumb, titleAside, plate, actions, className }: PageHeaderProps) {
  return (
    <header className={cn("sys-ph", plate && "sys-ph--plate", className)}>
      <Page className="sys-ph__inner">
        <div className="sys-ph__text">
          {breadcrumb?.length ? (
            <nav aria-label="Breadcrumb" className="sys-crumbs">
              <ol>
                {breadcrumb.map((c) => (
                  <li key={c.href}>
                    <NextLink href={c.href} prefetch={false}>
                      {c.label}
                    </NextLink>
                  </li>
                ))}
                {typeof title === "string" ? <li aria-current="page">{title}</li> : null}
              </ol>
            </nav>
          ) : null}
          {label ? <p className="sys-ph__label type-label">{label}</p> : null}
          <h1 className="sys-ph__title type-h1">
            {title}
            {titleAside ? (
              <>
                {" "}
                <span className="sys-ph__aside">{titleAside}</span>
              </>
            ) : null}
          </h1>
          {standfirst ? <p className="sys-ph__standfirst type-body-l">{standfirst}</p> : null}
          {actions ? <div className="sys-ph__actions">{actions}</div> : null}
        </div>
        {plate ? (
          <div className="sys-ph__plate">
            <Plate {...plate} aspect="4:5" priority />
          </div>
        ) : null}
      </Page>
    </header>
  );
}
