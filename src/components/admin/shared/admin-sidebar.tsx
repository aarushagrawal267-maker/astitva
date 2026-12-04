"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import type { AdminNavGroup } from "./nav";

function isCurrent(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Module navigation (permission-filtered on the server). Collapses behind a button below 1024 px. */
export function AdminSidebar({ nav }: { nav: readonly AdminNavGroup[] }) {
  const pathname = usePathname();
  // The menu is open for the page it was opened on, so navigating closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const navId = useId();

  return (
    <div className="admin-sidebar-wrap">
      <button
        type="button"
        className="admin-menu-toggle btn btn-secondary"
        aria-expanded={open}
        aria-controls={navId}
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        {open ? "Close menu" : "Menu"}
      </button>
      <div className="admin-sidebar" id={navId} data-open={open ? "true" : undefined}>
        <nav aria-label="Console" className="admin-nav">
          {nav.map((group) => (
            <div key={group.key} className="admin-nav-group">
              <p className="admin-nav-heading" id={`nav-${group.key}`}>
                {group.label}
              </p>
              <ul aria-labelledby={`nav-${group.key}`}>
                {group.items.map((item) => (
                  <li key={item.key}>
                    <NextLink
                      prefetch={false}
                      href={item.href}
                      className="admin-nav-link"
                      aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                    >
                      {item.label}
                    </NextLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
