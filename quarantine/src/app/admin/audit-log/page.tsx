import type { Metadata } from "next";
import NextLink from "next/link";
import { z } from "zod";
import {
  AdminAlert,
  AdminForbidden,
  AdminTime,
  CursorPagination,
  DataTable,
  DiffView,
  FilterBar,
  PageHeader,
  StatusPill,
  firstParam,
  hrefWith,
  parseDateParam,
  type SearchParamsRecord,
} from "@/components/admin/shared";
import { checkPagePermission, requireStaffContext } from "@/components/admin/shared/guard";
import { withTransaction } from "@/server/core/tx";
import { findStaffUserIdByEmail, getStaffDirectory } from "@/server/modules/identity";
import { listAuditLog, recordAudit, type AuditEntryDto } from "@/server/modules/platform";

export const metadata: Metadata = { title: "Audit log" };

const PAGE_SIZE = 50;
/** Rows scanned per request when a date range is set (keyset pages of 100). */
const MAX_SCAN_PAGES = 20;

const filterSchema = z.object({
  actor: z.string().max(254).optional(),
  action: z.string().regex(/^[a-z0-9_.]+$/i, "Letters, digits, dots and underscores only").max(120).optional(),
  entityType: z.string().regex(/^[A-Za-z0-9_]+$/).max(80).optional(),
  entityId: z.string().max(120).optional(),
  cursor: z.uuid().optional(),
});

/**
 * Audit log viewer (§15.8): read-only, filterable by actor, action, entity, entity id and date,
 * keyset-paginated, with field-by-field diffs. Viewing is itself audited (`audit.view`). There
 * is no edit or delete anywhere (the table is append-only in the database too).
 */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const ctx = await requireStaffContext();
  if (!(await checkPagePermission(ctx, "audit.view"))) return <AdminForbidden permission="audit.view" />;

  const params = await searchParams;
  const parsed = filterSchema.safeParse({
    actor: firstParam(params, "actor"),
    action: firstParam(params, "action"),
    entityType: firstParam(params, "entityType"),
    entityId: firstParam(params, "entityId"),
    cursor: firstParam(params, "cursor"),
  });
  const from = parseDateParam(params, "from");
  const to = parseDateParam(params, "to", "end");
  const filters = parsed.success ? parsed.data : {};

  // Actor: a user id, or a staff email resolved through identity.
  let actorUserId: string | undefined;
  let actorUnknown = false;
  if (filters.actor) {
    if (z.uuid().safeParse(filters.actor).success) actorUserId = filters.actor;
    else {
      actorUserId = (await findStaffUserIdByEmail(filters.actor)) ?? undefined;
      actorUnknown = !actorUserId;
    }
  }

  const { items, nextCursor } = actorUnknown
    ? { items: [] as AuditEntryDto[], nextCursor: null }
    : await collectPage({
        action: filters.action,
        entityType: filters.entityType,
        entityId: filters.entityId,
        actorUserId,
        cursor: filters.cursor,
        from,
        to,
      });

  // §15.8: viewing the audit log is itself logged, with the filters used.
  await withTransaction((tx) =>
    recordAudit(tx, {
      actor: ctx.actor,
      action: "audit.view",
      entityType: "AuditLog",
      entityId: "query",
      after: { ...filters, from: firstParam(params, "from"), to: firstParam(params, "to"), rows: items.length },
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    }),
  );

  const directory = await getStaffDirectory([...new Set(items.flatMap((i) => [i.actorUserId, i.approverUserId]).filter((v): v is string => Boolean(v)))]);
  const who = (userId: string | null) => {
    if (!userId) return null;
    const person = directory.get(userId);
    return person ? `${person.name ?? person.email} (${person.email})` : userId;
  };

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every staff write and security event, newest first. Read-only: entries cannot be edited or deleted by anyone."
      />
      <FilterBar
        action="/admin/audit-log"
        label="Filter the audit log"
        fields={[
          { kind: "text", name: "actor", label: "Actor (email or user id)", defaultValue: firstParam(params, "actor") },
          { kind: "text", name: "action", label: "Action", defaultValue: firstParam(params, "action"), placeholder: "e.g. setting.update" },
          { kind: "text", name: "entityType", label: "Entity type", defaultValue: firstParam(params, "entityType"), placeholder: "e.g. Setting" },
          { kind: "text", name: "entityId", label: "Entity id", defaultValue: firstParam(params, "entityId") },
          { kind: "date", name: "from", label: "From", defaultValue: firstParam(params, "from") },
          { kind: "date", name: "to", label: "To", defaultValue: firstParam(params, "to") },
        ]}
      />
      {!parsed.success ? <AdminAlert tone="error">Some filters were not valid and were ignored.</AdminAlert> : null}
      {actorUnknown ? <AdminAlert tone="info">No staff member has that email address.</AdminAlert> : null}
      <DataTable
        id="audit-table"
        caption={`Audit entries${filters.action ? ` for action ${filters.action}` : ""}`}
        rows={items}
        rowKey={(row) => row.id}
        empty="No audit entries match these filters."
        columns={[
          { key: "when", header: "When", cell: (row) => <AdminTime value={row.occurredAt} /> },
          {
            key: "action",
            header: "Action",
            cell: (row) => (
              <NextLink prefetch={false} href={hrefWith("/admin/audit-log", params, { action: row.action })} className="admin-code">
                {row.action}
              </NextLink>
            ),
          },
          {
            key: "actor",
            header: "Actor",
            cell: (row) => (
              <span>
                <StatusPill tone={row.actorType === "STAFF" ? "neutral" : "muted"}>{row.actorRole ?? row.actorType}</StatusPill>{" "}
                {who(row.actorUserId) ?? <span className="admin-muted">{row.actorType.toLowerCase()}</span>}
              </span>
            ),
          },
          {
            key: "entity",
            header: "Entity",
            cell: (row) => (
              <NextLink
                prefetch={false}
                href={hrefWith("/admin/audit-log", {}, { entityType: row.entityType, entityId: row.entityId })}
                className="admin-code"
              >
                {row.entityType} · {row.entityId}
              </NextLink>
            ),
          },
          {
            key: "changes",
            header: "Changes",
            cell: (row) => (
              <details>
                <summary className="cursor-pointer">
                  {row.reason ? <span>{row.reason}</span> : <span className="admin-muted">Show details</span>}
                </summary>
                <div className="mt-2 grid gap-2">
                  <DiffView before={row.before} after={row.after} caption={`Changes recorded by ${row.action}`} />
                  {row.approverUserId ? <p>Approved by {who(row.approverUserId)}</p> : null}
                  {row.requestId ? <p className="admin-muted admin-code">Request {row.requestId}</p> : null}
                </div>
              </details>
            ),
          },
        ]}
      />
      <CursorPagination pathname="/admin/audit-log" params={params} nextCursor={nextCursor} shown={items.length} />
    </>
  );
}

/**
 * One page of entries. The platform query filters by actor, action and entity; the date range is
 * applied here while walking newest-first keyset pages (ids are UUIDv7, so id order is time
 * order), stopping at the first entry older than `from`.
 */
async function collectPage(input: {
  action: string | undefined;
  entityType: string | undefined;
  entityId: string | undefined;
  actorUserId: string | undefined;
  cursor: string | undefined;
  from: Date | undefined;
  to: Date | undefined;
}): Promise<{ items: AuditEntryDto[]; nextCursor: string | null }> {
  const base = { action: input.action, entityType: input.entityType, entityId: input.entityId, actorUserId: input.actorUserId };
  if (!input.from && !input.to) return listAuditLog({ ...base, cursor: input.cursor ?? null, limit: PAGE_SIZE });

  const out: AuditEntryDto[] = [];
  let cursor: string | null = input.cursor ?? null;
  for (let i = 0; i < MAX_SCAN_PAGES; i += 1) {
    const page = await listAuditLog({ ...base, cursor, limit: 100 });
    for (const item of page.items) {
      if (input.from && item.occurredAt < input.from) return { items: out, nextCursor: null };
      if (input.to && item.occurredAt > input.to) continue;
      out.push(item);
      if (out.length === PAGE_SIZE) return { items: out, nextCursor: item.id };
    }
    if (!page.nextCursor) return { items: out, nextCursor: null };
    cursor = page.nextCursor;
  }
  // Scanned the limit without filling the page: continue from where the scan stopped.
  return { items: out, nextCursor: cursor };
}
