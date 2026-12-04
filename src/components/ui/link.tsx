import NextLink from "next/link";
import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { cn } from "@/lib/cn";

export type LinkVariant = "inline" | "standalone" | "nav" | "plain";

type NextLinkProps = ComponentPropsWithoutRef<typeof NextLink>;

export interface LinkProps extends Omit<NextLinkProps, "prefetch"> {
  /**
   * inline: body-text link, always underlined, thickens on hover.
   * standalone: footer and standalone links; 1 px underline at rest plus the graver line on hover/focus.
   * nav: single-line nav items; no underline at rest, graver line on hover/focus and aria-current.
   * plain: no link styling (cards wrap their own).
   */
  variant?: LinkVariant;
  /** Off by default (§6.14): prefetching is driven by intent, not viewport. */
  prefetch?: NextLinkProps["prefetch"];
  children: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
}

const variantClass: Record<LinkVariant, string | undefined> = {
  inline: "link",
  standalone: "link-standalone",
  nav: "link-nav",
  plain: undefined,
};

/** The house link (§5.8, §5B.15 H1 graver line). Wraps next/link; for external URLs pass an absolute href. */
export function Link({ variant = "inline", prefetch = false, className, children, ...rest }: LinkProps) {
  const graver = variant === "standalone" || variant === "nav";
  return (
    <NextLink
      prefetch={prefetch}
      className={cn(variantClass[variant], className)}
      {...(graver ? { "data-clip-reveal": "" } : {})}
      {...rest}
    >
      {graver ? <span className="link-label">{children}</span> : children}
    </NextLink>
  );
}
