/**
 * TextCard: a card with no image, for principles, channels and "read more" links. A hairline on top,
 * an optional Label (or numeral), a serif Card title, one short paragraph and an optional TextLink.
 * Sits in a CardGrid.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { TextLink } from "./text-link";

export interface TextCardProps {
  title: ReactNode;
  label?: ReactNode;
  children?: ReactNode;
  link?: { label: string; href: string };
  /** Heading level; H3 by default (cards sit under a section's H2). */
  as?: "h2" | "h3";
  className?: string;
}

export function TextCard({ title, label, children, link, as: Tag = "h3", className }: TextCardProps) {
  return (
    <div className={cn("sys-textcard", className)}>
      {label ? <p className="sys-textcard__label type-label">{label}</p> : null}
      <Tag className="sys-textcard__title type-card-title">{title}</Tag>
      {children ? <div className="sys-textcard__body">{children}</div> : null}
      {link ? (
        <TextLink href={link.href} className="sys-textcard__link">
          {link.label}
        </TextLink>
      ) : null}
    </div>
  );
}
