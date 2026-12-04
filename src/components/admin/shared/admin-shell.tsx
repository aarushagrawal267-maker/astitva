import NextLink from "next/link";
import type { ReactNode } from "react";
import { AdminSidebar } from "./admin-sidebar";
import { CommandPalette } from "./command-palette";
import type { AdminNavGroup } from "./nav";

export interface AdminShellStaff {
  name: string;
  email: string;
  role: string;
}

export interface AdminShellProps {
  /** Already filtered to the actor's permissions (filterAdminNav). */
  nav: readonly AdminNavGroup[];
  /** The signed-in person. Omitted when nobody can sign in yet (FRONTEND-ONLY MODE preview). */
  staff?: AdminShellStaff | undefined;
  /** The sign-out control (a form posting to the staff logout action). */
  signOut?: ReactNode;
  children: ReactNode;
}

/**
 * The console frame (§15.1, §6.1): top bar with the command palette and the signed-in person,
 * permission-filtered module navigation, and the main region. Dense and quiet; no marketing motion.
 */
export function AdminShell({ nav, staff, signOut, children }: AdminShellProps) {
  return (
    <div className="admin-shell">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:bg-paper focus:p-2">
        Skip to content
      </a>
      <header className="admin-topbar">
        <NextLink prefetch={false} href="/admin" className="admin-wordmark">
          ASTITVA <span className="admin-muted font-sans text-small font-normal">Console</span>
        </NextLink>
        <div className="ms-auto flex items-center gap-3">
          {/* The palette also jumps to module screens by identifier; without a signed-in person there are none. */}
          {staff ? <CommandPalette nav={nav} /> : null}
          {staff ? (
            <p className="hidden text-end leading-tight md:block" data-staff-identity="">
              <span className="block font-medium">{staff.name}</span>
              <span className="admin-muted block text-caption">
                {roleLabel(staff.role)} · {staff.email}
              </span>
            </p>
          ) : (
            <p className="admin-muted hidden text-end leading-tight md:block" data-staff-identity="none">
              Preview · no staff sign-in yet
            </p>
          )}
          {signOut}
        </div>
      </header>
      <AdminSidebar nav={nav} />
      <main id="admin-main" tabIndex={-1} className="admin-main">
        {children}
      </main>
    </div>
  );
}

export function roleLabel(role: string): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}
