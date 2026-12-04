import NextLink from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "./alert";
import { hrefWith, type SearchParamsRecord, type SortState } from "./search-params";
import { TableKeyboardNav } from "./table-keyboard-nav";

export interface DataTableColumn<Row> {
  key: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  /** Numbers and money align to the end. */
  align?: "start" | "end";
  /** When set, the header links to `?sort=<sortKey>` (server-side sorting, §15.5). */
  sortKey?: string;
  /** Header cell rendered visually hidden (e.g. an actions column). */
  hiddenHeader?: boolean;
  className?: string;
}

export interface DataTableProps<Row> {
  /** Accessible name; rendered as the table caption. */
  caption: ReactNode;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  /** Shown instead of the table when there are no rows. */
  empty?: ReactNode;
  /** Enables sortable headers; pass the list's pathname and current params. */
  sorting?: { pathname: string; params: SearchParamsRecord; state: SortState<string> };
  /** j/k row navigation (§15.1); Enter opens the first link in the row. */
  keyboard?: boolean;
  id?: string;
}

/**
 * The shared admin list table (§15.5): dense rows, a caption, sortable headers through the URL and
 * keyboard row navigation. Server component; cells are rendered on the server.
 */
export function DataTable<Row>({ caption, columns, rows, rowKey, empty, sorting, keyboard = true, id = "admin-table" }: DataTableProps<Row>) {
  if (rows.length === 0) {
    return <EmptyState title={empty ?? "Nothing to show"} />;
  }
  return (
    <div className="admin-table-wrap">
      <table className="admin-table" id={id} data-keyboard-table={keyboard ? "" : undefined}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                data-align={column.align}
                aria-sort={sortAria(sorting?.state, column.sortKey)}
                className={column.className}
              >
                {column.hiddenHeader ? <span className="sr-only">{column.header}</span> : renderHeader(column, sorting)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} data-row="">
              {columns.map((column) => (
                <td key={column.key} data-align={column.align} className={column.className}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {keyboard ? <TableKeyboardNav tableId={id} /> : null}
    </div>
  );
}

function sortAria(state: SortState<string> | undefined, sortKey: string | undefined): "ascending" | "descending" | undefined {
  if (!state || !sortKey || state.key !== sortKey) return undefined;
  return state.dir === "asc" ? "ascending" : "descending";
}

function renderHeader<Row>(column: DataTableColumn<Row>, sorting: DataTableProps<Row>["sorting"]): ReactNode {
  if (!sorting || !column.sortKey) return column.header;
  const active = sorting.state.key === column.sortKey;
  const nextDir = active && sorting.state.dir === "asc" ? "desc" : "asc";
  return (
    <NextLink
      prefetch={false}
      className="admin-sort-link"
      href={hrefWith(sorting.pathname, sorting.params, { sort: column.sortKey, dir: nextDir })}
    >
      {column.header}
      <span aria-hidden="true">{active ? (sorting.state.dir === "asc" ? "↑" : "↓") : "↕"}</span>
      <span className="sr-only">{active ? `, sorted ${sorting.state.dir === "asc" ? "ascending" : "descending"}` : ", sortable"}</span>
    </NextLink>
  );
}
