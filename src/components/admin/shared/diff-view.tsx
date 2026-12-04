/**
 * Field-by-field before/after view for audit entries and optimistic-lock conflicts (§15.5, §15.8).
 * Values arrive already redacted by the platform audit writer; this only renders them.
 */

type Json = unknown;

function isPlainObject(value: Json): value is Record<string, Json> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function render(value: Json): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export interface DiffRow {
  field: string;
  before: Json;
  after: Json;
  changed: boolean;
}

/** Flattens two JSON values into comparable rows (top-level keys; nested values stringified). */
export function diffRows(before: Json, after: Json): DiffRow[] {
  if (!isPlainObject(before) && !isPlainObject(after)) {
    if (before === undefined && after === undefined) return [];
    return [{ field: "value", before, after, changed: render(before) !== render(after) }];
  }
  const b = isPlainObject(before) ? before : {};
  const a = isPlainObject(after) ? after : {};
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)])).sort();
  return keys.map((field) => ({ field, before: b[field], after: a[field], changed: render(b[field]) !== render(a[field]) }));
}

export function DiffView({ before, after, caption = "Changes" }: { before: Json; after: Json; caption?: string }) {
  const rows = diffRows(before, after);
  if (rows.length === 0) return <p className="admin-muted">No field data recorded.</p>;
  return (
    <table className="admin-diff">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Field</th>
          <th scope="col">Before</th>
          <th scope="col">After</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.field}>
            <th scope="row">{row.field}</th>
            <td>{row.before === undefined ? <span className="admin-muted">—</span> : row.changed ? <del>{render(row.before)}</del> : render(row.before)}</td>
            <td>{row.after === undefined ? <span className="admin-muted">—</span> : row.changed ? <ins>{render(row.after)}</ins> : render(row.after)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
