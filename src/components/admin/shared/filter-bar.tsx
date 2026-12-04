import NextLink from "next/link";
import type { ReactNode } from "react";

export type FilterField =
  | { kind: "text"; name: string; label: string; defaultValue?: string | undefined; placeholder?: string; inputMode?: "text" | "search" }
  | { kind: "date"; name: string; label: string; defaultValue?: string | undefined }
  | {
      kind: "select";
      name: string;
      label: string;
      defaultValue?: string | undefined;
      options: readonly { value: string; label: string }[];
      /** Label of the empty option ("Any"). */
      anyLabel?: string;
    };

export interface FilterBarProps {
  /** The list route the form submits to (GET). */
  action: string;
  fields: readonly FilterField[];
  /** Params that must survive a filter change (e.g. sort). */
  keep?: Record<string, string | undefined>;
  /** Accessible name of the filter region. */
  label?: string;
  extra?: ReactNode;
}

/**
 * Filters as a plain GET form, so they live in the URL, work without JavaScript and can be shared
 * (§15.5). Submitting resets to page 1 because `page` is not carried.
 */
export function FilterBar({ action, fields, keep, label = "Filters", extra }: FilterBarProps) {
  return (
    <form method="get" action={action} role="search" aria-label={label} className="admin-filters">
      {fields.map((field) => {
        const id = `filter-${field.name}`;
        return (
          <div className="field" key={field.name}>
            <label htmlFor={id} className="field-label">
              {field.label}
            </label>
            {field.kind === "select" ? (
              <div className="select-wrap">
                <select id={id} name={field.name} defaultValue={field.defaultValue ?? ""} className="select">
                  <option value="">{field.anyLabel ?? "Any"}</option>
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <input
                id={id}
                name={field.name}
                type={field.kind === "date" ? "date" : "text"}
                inputMode={field.kind === "text" ? field.inputMode : undefined}
                placeholder={field.kind === "text" ? field.placeholder : undefined}
                defaultValue={field.defaultValue ?? ""}
                className="input"
                autoComplete="off"
              />
            )}
          </div>
        );
      })}
      {keep
        ? Object.entries(keep).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))
        : null}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary">
          Apply filters
        </button>
        <NextLink prefetch={false} href={action} className="btn btn-secondary">
          Clear
        </NextLink>
      </div>
      {extra}
    </form>
  );
}
