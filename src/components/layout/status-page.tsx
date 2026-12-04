/**
 * Shared composition for 404, 500 and maintenance (§4.12) in the (site) visual language: kicker, H1,
 * a short teak rule, Body L, actions, and a hairline list of ways forward. Pure render (no hooks), so
 * client error boundaries can use it too.
 */
import NextLink from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";

export interface StatusPageProps {
  kicker: string;
  heading: string;
  body: ReactNode;
  children?: ReactNode;
  linksHeading?: string;
  links?: readonly { label: string; href: string }[];
}

export function StatusPage({ kicker, heading, body, children, linksHeading, links }: StatusPageProps) {
  return (
    <div className="status-page container-content grid-house">
      <div className="status-page__main">
        <p className="type-label">{kicker}</p>
        <h1 className="type-h1 mt-4 text-ink" tabIndex={-1}>
          {heading}
        </h1>
        <hr className="status-page__rule" />
        <div className="type-body-l measure text-ink">{body}</div>
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
      {links?.length ? (
        <nav className="status-page__aside" aria-label={linksHeading}>
          {linksHeading ? <p className="type-label mb-3">{linksHeading}</p> : null}
          <ul className="status-page__links">
            {links.map((l) => (
              <li key={l.href}>
                <NextLink href={l.href} prefetch={false}>
                  <span>{l.label}</span>
                  <ArrowRightIcon />
                </NextLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

