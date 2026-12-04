"use client";

import { AdminField, AdminForm } from "@/components/admin/shared/admin-form";
import { Input } from "@/components/ui/input";
import { decideApprovalAction } from "@/server/actions/admin";

/** Approve / reject controls for one pending request (§10.8). Each submits separately. */
export function ApprovalDecisionForm({ id, title }: { id: string; title: string }) {
  return (
    <div className="grid min-w-64 gap-2">
      <AdminForm
        action={decideApprovalAction}
        submitLabel="Approve"
        pendingLabel="Approving…"
        aria-label={`Approve: ${title}`}
        className="grid gap-2"
        confirm={{
          title: `Approve this ${title.toLowerCase()}?`,
          description: "The change is applied as soon as you approve. You are recorded as the second person (checker) in the audit log.",
          confirmLabel: "Approve and apply",
        }}
      >
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="decision" value="APPROVE" />
      </AdminForm>
      <details>
        <summary className="btn btn-text cursor-pointer list-none">Reject…</summary>
        <AdminForm action={decideApprovalAction} submitLabel="Reject" submitVariant="secondary" pendingLabel="Rejecting…" aria-label={`Reject: ${title}`} className="mt-2 grid gap-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="decision" value="REJECT" />
          <AdminField name="note" label="Reason for rejecting">
            <Input name="note" maxLength={1000} required />
          </AdminField>
        </AdminForm>
      </details>
    </div>
  );
}
