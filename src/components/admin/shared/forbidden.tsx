import NextLink from "next/link";

/**
 * Shown when requirePermission refuses a page (§10.7). The refusal has already been written to the
 * audit log as `access.denied` by the identity module; the copy says so.
 */
export function AdminForbidden({ permission }: { permission?: string }) {
  return (
    <div className="admin-forbidden" data-admin-forbidden="">
      <p className="admin-muted">403 · Not permitted</p>
      <h1 className="admin-page-title mt-1">You don&rsquo;t have permission for this. It has been recorded.</h1>
      <p className="mt-3">
        Your role does not include this part of the console. If you need it for your work, ask an owner or admin to review your
        role; role changes need a second person&rsquo;s approval.
      </p>
      {permission ? (
        <p className="admin-muted mt-2">
          Required permission: <code className="admin-code">{permission}</code>
        </p>
      ) : null}
      <p className="mt-4">
        <NextLink prefetch={false} href="/admin" className="link">
          Back to the dashboard
        </NextLink>
      </p>
    </div>
  );
}
