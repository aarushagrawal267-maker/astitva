import type { Metadata } from "next";
import NextLink from "next/link";
import { AdminAlert } from "@/components/admin/shared/alert";
import { ADMIN_NAV } from "@/components/admin/shared/nav";
import { PageHeader, Section } from "@/components/admin/shared/page-header";

export const metadata: Metadata = { title: "Staff console" };

/** The module areas the console will hold (§15.2), without the dashboard itself. */
const AREAS = ADMIN_NAV.filter((group) => group.key !== "overview");

/**
 * /admin in FRONTEND-ONLY MODE: an honest placeholder inside the console shell. Nothing here reads
 * a session or the database; staff sign-in, the module screens and every write arrive with the
 * backend (§15, docs/build/INTEGRATION_NOTES.md).
 */
export default function AdminPreviewPage() {
  return (
    <>
      <PageHeader
        title="Staff console — coming with the backend"
        description="This build is the public website only. There is no staff sign-in yet, and nothing on this page is connected to real orders, makers or certificates."
      />
      <div className="mt-6 grid max-w-3xl gap-6">
        <AdminAlert tone="info" title="Nothing to sign in to yet">
          <p>
            The console needs the house database, staff accounts with two-factor sign-in and the audit log. They are built in the backend phase,
            and this page will become the dashboard then.
          </p>
        </AdminAlert>
        <Section title="What the console will hold">
          <ul className="admin-panel grid gap-3 sm:grid-cols-2">
            {AREAS.map((group) => (
              <li key={group.key}>
                <p className="font-medium">{group.label}</p>
                <p className="admin-muted">{group.items.map((item) => item.label).join(", ")}</p>
              </li>
            ))}
          </ul>
        </Section>
        <p>
          <NextLink prefetch={false} href="/" className="btn btn-secondary">
            Back to the website
          </NextLink>
        </p>
      </div>
    </>
  );
}
