/**
 * TextLink: every secondary link on the site ("View all →", "Read the Maker Charter →"). Sans, --text,
 * a 1 px underline that tightens on hover, and a trailing arrow that moves 2 px. Uses next/link, so the
 * static export's base path is applied automatically.
 */
import NextLink from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TextLinkProps extends Omit<ComponentPropsWithoutRef<typeof NextLink>, "children"> {
  children: ReactNode;
  /** Hide the arrow (inline use inside a sentence). */
  plain?: boolean;
}

export function TextLink({ children, className, plain = false, prefetch = false, ...rest }: TextLinkProps) {
  return (
    <NextLink prefetch={prefetch} className={cn("sys-textlink", className)} {...rest}>
      <span className="sys-textlink__label">{children}</span>
      {plain ? null : (
        <span className="sys-textlink__arrow" aria-hidden="true">
          →
        </span>
      )}
    </NextLink>
  );
}
