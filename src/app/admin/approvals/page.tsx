import type { Metadata } from "next";
import {
  AdminForbidden,
  AdminTime,
  CursorPagination,
  DataTable,
  FilterBar,
  PageHeader,
  StatusPill,
  firstParam,
  toneForStatus,
  type SearchParamsRecord,
} from "@/components/admin/shared";
import { checkPagePermission, hasPermission, requireStaffContext, type StaffContext } from "@/components/admin/shared/guard";
import { ApprovalDecisionForm } from "@/components/admin/platform/approval-decision-form";
import { getStaffDirectory, type Permission } from "@/server/modules/identity";
import { listApprovalRequests, type ApprovalRequestDto } from "@/server/modules/platform";

export const metadata: Metadata = { title: "Approvals" };

const KIND_LABEL: Record<string, string> = {
  STAFF_ROLE_CHANGE: "Staff role change",
  SETTING_CHANGE: "Setting change",
  CERTIFICATE_REVOKE: "Certificate revocation",
  CERTIFICATE_REISSUE: "Certificate reissue",
  CERTIFICATE_CORRECT: "Certificate correction",
  CERTIFICATE_LEGACY_ISSUE: "Legacy certificate",
  ARTISAN_BANK_CHANGE: "Artisan bank details",
  ARTISAN_ACTIVATION: "Artisan activation",
};

/** Checker permission per kind (§10.8); the server action enforces the same map. */
const CHECKER: Record<string, Permission> = {
  STAFF_ROLE_CHANGE: "staff.manage",
  SETTING_CHANGE: "settings.edit",
  CERTIFICATE_REVOKE: "certificates.approve",
  CERTIFICATE_REISSUE: "certificates.approve",
  CERTIFICATE_CORRECT: "certificates.approve",
  CERTIFICATE_LEGACY_ISSUE: "certificates.approve",
  ARTISAN_BANK_CHANGE: "payouts.approve",
  ARTISAN_ACTIVATION: "artisans.activate",
};

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "EXPIRED", "CANCELLED"] as const;

/** The kinds this person can check, for the inbox view. */
function checkableKinds(ctx: StaffContext): string[] {
  return Object.entries(CHECKER)
    .filter(([, permission]) => hasPermission(ctx, permission))
    .map(([kind]) => kind);
}

/**
 * Approvals inbox (§10.8 maker-checker). Lists requests of the kinds this person may decide; a
 * request can only be decided by someone other than the person who filed it, after step-up.
 */
export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const ctx = await requireStaffContext();
  const kinds = checkableKinds(ctx);
  if (kinds.length === 0 && !(await checkPagePermission(ctx, "staff.manage"))) return <AdminForbidden permission="staff.manage" />;

  const params = await searchParams;
  const statusParam = firstParam(params, "status");
  const status = statusParam === "ALL" ? undefined : (STATUSES.find((s) => s === statusParam) ?? "PENDING");
  const kindParam = firstParam(params, "kind");
  const kindFilter = kindParam && kinds.includes(kindParam) ? [kindParam] : kinds;
  const cursor = firstParam(params, "cursor");

  const { items, nextCursor } = await listApprovalRequests({
    status,
    kind: kindFilter as ApprovalRequestDto["kind"][],
    cursor: cursor ?? null,
    limit: 50,
  });
  const directory = await getStaffDirectory([...new Set(items.flatMap((i) => [i.requestedById, i.decidedById]).filter((v): v is string => Boolean(v)))]);
  const who = (id: string | null) => (id ? (directory.get(id)?.name ?? directory.get(id)?.email ?? id) : null);

  return (
    <>
      <PageHeader
        title="Approvals"
        description="Maker-checker requests waiting for a second person. You cannot decide a request you filed; deciding needs a fresh authenticator code."
      />
      <FilterBar
        action="/admin/approvals"
        label="Filter approvals"
        fields={[
          {
            kind: "select",
            name: "status",
            label: "Status",
            defaultValue: statusParam ?? "PENDING",
            anyLabel: "Pending",
            options: [...STATUSES.filter((s) => s !== "PENDING").map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() })), { value: "ALL", label: "All" }],
          },
          { kind: "select", name: "kind", label: "Kind", defaultValue: kindParam, options: kinds.map((k) => ({ value: k, label: KIND_LABEL[k] ?? k })) },
        ]}
      />
      <DataTable
        id="approvals-table"
        caption={`${status ? status.toLowerCase() : "All"} requests`}
        rows={items}
        rowKey={(row) => row.id}
        empty={status === "PENDING" ? "Nothing is waiting for approval." : "No requests match these filters."}
        columns={[
          { key: "kind", header: "Request", cell: (row) => <span className="font-medium">{KIND_LABEL[row.kind] ?? row.kind}</span> },
          { key: "change", header: "Proposed change", cell: (row) => <PayloadSummary payload={row.payload} note={row.note} /> },
          { key: "by", header: "Requested by", cell: (row) => <>{who(row.requestedById)}</> },
          { key: "created", header: "Filed", cell: (row) => <AdminTime value={row.createdAt} /> },
          {
            key: "status",
            header: "Status",
            cell: (row) => (
              <span>
                <StatusPill tone={toneForStatus(row.status)}>{row.status === "PENDING" ? "Pending approval" : row.status.toLowerCase()}</StatusPill>
                {row.status === "PENDING" && row.expiresAt ? (
                  <span className="admin-muted block">
                    expires <AdminTime value={row.expiresAt} />
                  </span>
                ) : null}
                {row.decidedById ? <span className="admin-muted block">by {who(row.decidedById)}</span> : null}
              </span>
            ),
          },
          {
            key: "decide",
            header: "Decision",
            hiddenHeader: true,
            cell: (row) =>
              row.status !== "PENDING" ? null : row.requestedById === ctx.actor.userId ? (
                <span className="admin-muted">You filed this; another person must decide.</span>
              ) : (
                <ApprovalDecisionForm id={row.id} title={KIND_LABEL[row.kind] ?? row.kind} />
              ),
          },
        ]}
      />
      <CursorPagination pathname="/admin/approvals" params={params} nextCursor={nextCursor} shown={items.length} noun="requests" />
    </>
  );
}

function PayloadSummary({ payload, note }: { payload: unknown; note: string | null }) {
  const entries = payload && typeof payload === "object" && !Array.isArray(payload) ? Object.entries(payload as Record<string, unknown>) : [];
  return (
    <div>
      {entries.length > 0 ? (
        <dl className="admin-dl">
          {entries.map(([key, value]) => (
            <div key={key} className="contents">
              <dt>{key}</dt>
              <dd className="admin-code">{typeof value === "string" ? value : JSON.stringify(value)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <span className="admin-muted">No details</span>
      )}
      {note ? <p className="mt-1">“{note}”</p> : null}
    </div>
  );
}
