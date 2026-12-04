"use client";

import { usePathname } from "next/navigation";
import { Link } from "@/components/ui/link";
import { ACCOUNT_OVERVIEW, isCurrentSection, readySections } from "./nav";
import { SignOutForm } from "./sign-out-form";

/**
 * The account's text rail (§5B.11): desktop only (the layout hides it below 1024 px). On mobile, /account itself is the menu and there is no
 * sticky tab bar. Single-line nav links rest without an underline; the current one carries the graver
 * line and aria-current (§5.8).
 */
export function AccountRail() {
  const pathname = usePathname();
  const items = [ACCOUNT_OVERVIEW, ...readySections()];
  return (
    <nav aria-label="Account" data-testid="account-rail">
      <ul className="grid gap-1 border-t border-line pt-4">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              variant="nav"
              className="type-body"
              aria-current={isCurrentSection(pathname, item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
      <SignOutForm className="mt-6 border-t border-line pt-4" />
    </nav>
  );
}
