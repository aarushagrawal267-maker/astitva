/**
 * Section and SectionHeading (RESTRUCTURE_PLAN §3).
 *
 * Section: the vertical rhythm, 96 px on desktop and 64 px on mobile between sections. Tones: `paper`
 * (the page ground, burgundy, default), `sandstone` (a raised burgundy band; the name is historical) and
 * `lamp` (the deeper burgundy band with a warm glow and gold hairlines; at most one per page). Two paper sections in a row share one gap, never a double one.
 *
 * SectionHeading: an optional Label, the H2, an optional one-paragraph intro, and an optional
 * "View all →" TextLink aligned right.
 */
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Page } from "./page";
import { TextLink } from "./text-link";

export type SectionTone = "paper" | "sandstone" | "lamp";

export interface SectionProps extends Omit<ComponentPropsWithoutRef<"section">, "title"> {
  tone?: SectionTone;
  /** Shorthand for a SectionHeading at the top. */
  heading?: SectionHeadingProps;
  /** Wrap children in <Page> (default). Pass false for full-bleed content. */
  contained?: boolean;
}

export function Section({ tone = "paper", heading, contained = true, className, children, ...rest }: SectionProps) {
  const body = (
    <>
      {heading ? <SectionHeading {...heading} /> : null}
      {children}
    </>
  );
  return (
    <section
      className={cn("sys-section", className)}
      data-tone={tone}
      {...(tone === "lamp" ? { "data-light": "lamp" } : {})}
      {...rest}
    >
      {contained ? <Page>{body}</Page> : body}
    </section>
  );
}

export interface SectionHeadingProps {
  title: ReactNode;
  label?: ReactNode;
  intro?: ReactNode;
  /** "View all →" link aligned right. */
  action?: { label: string; href: string };
  /** Heading level; H2 by default. */
  as?: "h2" | "h3";
  id?: string;
  className?: string;
}

export function SectionHeading({ title, label, intro, action, as: Tag = "h2", id, className }: SectionHeadingProps) {
  return (
    <div className={cn("sys-sh", className)}>
      <div className="sys-sh__text">
        {label ? <p className="sys-sh__label type-label">{label}</p> : null}
        <Tag id={id} className={cn("sys-sh__title", Tag === "h2" ? "type-h2" : "type-h3")}>
          {title}
        </Tag>
        {intro ? <p className="sys-sh__intro type-body">{intro}</p> : null}
      </div>
      {action ? (
        <TextLink href={action.href} className="sys-sh__action">
          {action.label}
        </TextLink>
      ) : null}
    </div>
  );
}
