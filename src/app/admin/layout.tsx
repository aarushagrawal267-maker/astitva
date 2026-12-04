import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/shared/admin-shell";
import { filterAdminNav } from "@/components/admin/shared/nav";
import "./admin.css";

/**
 * The admin group (§6.1): its own shell, dense utilitarian UI, never indexed.
 *
 * FRONTEND-ONLY MODE (docs/build/BUILD_BRIEF.md): the staff console is out of scope until the
 * backend exists, so this layout is static and reads no session. It renders the reusable shell
 * with only the Overview entry (no permissions, so filterAdminNav keeps just the dashboard) and no
 * signed-in person. Module screens built against the backend are parked in ./_parked (private
 * folder, not routed) and quarantine/ (excluded from the build); see docs/build/INTEGRATION_NOTES.md.
 * Imports come from the shell files directly, not the barrel, so no Server Action module (and
 * nothing under src/server) is pulled into this route.
 */
export const metadata: Metadata = {
  title: { default: "Console", template: "%s · ASTITVA Console" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "same-origin",
};

const PREVIEW_NAV = filterAdminNav(new Set());

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-root" data-admin="">
      <AdminShell nav={PREVIEW_NAV}>{children}</AdminShell>
    </div>
  );
}
