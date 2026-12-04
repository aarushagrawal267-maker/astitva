import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AdminShell, filterAdminNav } from "@/components/admin/shared";
import { SignOutButton } from "@/components/admin/auth/sign-out-button";
import { getStaffProfile } from "@/server/modules/identity";
import { getRequestContext } from "@/server/modules/identity";
import "./admin.css";

/**
 * The admin group (§6.1): its own shell, dense utilitarian UI, never indexed, staff session and
 * 2FA required. Module pages under src/app/admin/<area>/ inherit the shell automatically.
 *
 * The frame reads the session, so it streams behind a Suspense boundary (Cache Components). When
 * nobody is signed in (the login page) the children render without the console chrome; every page
 * still calls requireStaffContext() itself, so this layout is never the only guard.
 */
export const metadata: Metadata = {
  title: { default: "Console", template: "%s · ASTITVA Console" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "same-origin",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-root" data-admin="">
      <Suspense fallback={<AdminLoading />}>
        <AdminFrame>{children}</AdminFrame>
      </Suspense>
    </div>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const ctx = await getRequestContext();
  if (ctx.actor.kind !== "staff") return <>{children}</>;
  const profile = await getStaffProfile(ctx.actor.userId);
  return (
    <AdminShell
      nav={filterAdminNav(ctx.actor.permissions)}
      staff={{ name: profile?.name ?? "Staff member", email: profile?.email ?? "", role: ctx.actor.roles[0] ?? "STAFF" }}
      signOut={<SignOutButton />}
    >
      {children}
    </AdminShell>
  );
}

function AdminLoading() {
  return (
    <p className="admin-muted p-6" role="status">
      Loading the console…
    </p>
  );
}
