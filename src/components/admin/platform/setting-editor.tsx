"use client";

import { AdminField, AdminForm } from "@/components/admin/shared/admin-form";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { proposeSettingAction, updateSettingAction } from "@/server/actions/admin";

export interface SettingEditorProps {
  settingKey: string;
  /** Current value as JSON text. */
  value: string;
  version: number;
  mode: "edit" | "propose";
  kind: "boolean" | "number" | "json";
}

/**
 * Inline editor for one setting (§15.9). Sends the version shown on screen so a concurrent change
 * is refused rather than overwritten (§15.5). Step-up is prompted inline when needed.
 */
export function SettingEditor({ settingKey, value, version, mode, kind }: SettingEditorProps) {
  const label = mode === "edit" ? "Edit" : "Propose a change";
  return (
    <details>
      <summary className="btn btn-secondary cursor-pointer list-none" aria-label={`${label}: ${settingKey}`}>
        {label}
      </summary>
      <div className="admin-panel mt-2 min-w-72">
        <AdminForm
          action={mode === "edit" ? updateSettingAction : proposeSettingAction}
          submitLabel={mode === "edit" ? "Save setting" : "File proposal"}
          pendingLabel="Saving…"
          aria-label={`${label}: ${settingKey}`}
          confirm={
            mode === "edit"
              ? {
                  title: `Change ${settingKey}?`,
                  description: "The new value applies immediately across the site and is recorded in the audit log with the old value.",
                  confirmLabel: "Save setting",
                }
              : undefined
          }
        >
          <input type="hidden" name="key" value={settingKey} />
          <input type="hidden" name="version" value={version} />
          <AdminField name="value" label="New value" hint={kind === "json" ? "JSON, e.g. a list in [ ]" : undefined}>
            {kind === "boolean" ? (
              <Select name="value" defaultValue={value}>
                <option value="true">On (true)</option>
                <option value="false">Off (false)</option>
              </Select>
            ) : kind === "number" ? (
              <Input name="value" inputMode="numeric" defaultValue={value} required />
            ) : (
              <Textarea name="value" defaultValue={value} required rows={3} spellCheck={false} />
            )}
          </AdminField>
          <AdminField name="reason" label="Reason" optional>
            <Input name="reason" maxLength={500} />
          </AdminField>
        </AdminForm>
      </div>
    </details>
  );
}
