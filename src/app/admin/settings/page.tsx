import type { Metadata } from "next";
import { AdminForbidden, AdminTime, PageHeader, Section, StatusPill } from "@/components/admin/shared";
import { checkPagePermission, hasPermission, requireStaffContext } from "@/components/admin/shared/guard";
import { SettingEditor } from "@/components/admin/platform/setting-editor";
import { listSettings, type SettingListItem } from "@/server/modules/platform";

export const metadata: Metadata = { title: "Settings" };

const GROUP_LABELS: Record<string, string> = {
  site: "Site",
  commerce: "Commerce",
  auth: "Sign-in and security",
  viewingRoom: "Viewing Room",
  media3d: "3D budgets",
  experience: "Experience",
  search: "Search",
  other: "Other",
};

/**
 * Settings (§15.9): versioned, audited Setting rows. OWNER and ADMIN edit (`settings.edit`, with
 * step-up); FINANCE proposes financial keys through an approval request. Every saved change
 * appears in the audit log with the before and after values.
 */
export default async function SettingsPage() {
  const ctx = await requireStaffContext();
  const canEdit = hasPermission(ctx, "settings.edit");
  const canPropose = !canEdit && hasPermission(ctx, "pricing.manage_rates");
  if (!canEdit && !canPropose && !(await checkPagePermission(ctx, "settings.edit"))) {
    return <AdminForbidden permission="settings.edit" />;
  }

  const settings = await listSettings();
  const groups = new Map<string, SettingListItem[]>();
  for (const setting of settings) groups.set(setting.group, [...(groups.get(setting.group) ?? []), setting]);

  return (
    <>
      <PageHeader
        title="Settings"
        description={
          canEdit
            ? "Changes take effect at once, are versioned and are written to the audit log. You will be asked for a fresh authenticator code."
            : "You can propose changes to financial settings; an owner or admin applies them from Approvals."
        }
      />
      {[...groups.entries()].map(([group, items]) => (
        <Section key={group} id={`settings-${group}`} title={GROUP_LABELS[group] ?? group}>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption className="sr-only">{GROUP_LABELS[group] ?? group} settings</caption>
              <thead>
                <tr>
                  <th scope="col">Setting</th>
                  <th scope="col">Value</th>
                  <th scope="col">Version</th>
                  <th scope="col">Last change</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((setting) => (
                  <tr key={setting.key} data-setting-key={setting.key}>
                    <td>
                      <p className="admin-code">{setting.key}</p>
                      <p className="admin-muted">{setting.description}</p>
                      <p className="mt-1 flex flex-wrap gap-1">
                        {setting.isDefault ? <StatusPill tone="muted">Default</StatusPill> : null}
                        {setting.requiresStepUp ? <StatusPill tone="accent">Policy</StatusPill> : null}
                        {setting.financial ? <StatusPill tone="warning">Financial</StatusPill> : null}
                      </p>
                    </td>
                    <td>
                      <code className="admin-code" data-setting-value="">
                        {JSON.stringify(setting.value)}
                      </code>
                    </td>
                    <td data-align="end">{setting.version}</td>
                    <td>
                      <AdminTime value={setting.updatedAt} />
                    </td>
                    <td>
                      {canEdit || (canPropose && setting.financial) ? (
                        <SettingEditor
                          settingKey={setting.key}
                          value={JSON.stringify(setting.value)}
                          version={setting.version}
                          mode={canEdit ? "edit" : "propose"}
                          kind={typeof setting.value === "boolean" ? "boolean" : typeof setting.value === "number" ? "number" : "json"}
                        />
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ))}
    </>
  );
}
