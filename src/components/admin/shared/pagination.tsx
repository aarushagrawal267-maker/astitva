import NextLink from "next/link";
import { hrefWith, type SearchParamsRecord } from "./search-params";

export interface PaginationProps {
  pathname: string;
  params: SearchParamsRecord;
  page: number;
  pageSize: number;
  /** Total rows when known; otherwise pass `hasNextPage`. */
  total?: number;
  hasNextPage?: boolean;
  /** Shown in the summary, e.g. "entries". */
  noun?: string;
}

/** Previous / next pagination that keeps every filter in the URL (§15.5). */
export function Pagination({ pathname, params, page, pageSize, total, hasNextPage, noun = "rows" }: PaginationProps) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastPage = total === undefined ? undefined : Math.max(1, Math.ceil(total / pageSize));
  const hasNext = lastPage !== undefined ? page < lastPage : Boolean(hasNextPage);
  const to = total === undefined ? (page - 1) * pageSize + pageSize : Math.min(total, page * pageSize);
  return (
    <nav className="admin-pagination" aria-label="Pagination">
      <p className="admin-muted" aria-live="polite">
        {total === undefined ? `Page ${page}` : total === 0 ? `No ${noun}` : `${from}–${to} of ${total} ${noun}`}
        {lastPage !== undefined && total !== 0 ? ` · page ${page} of ${lastPage}` : null}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <NextLink prefetch={false} className="btn btn-secondary" href={hrefWith(pathname, params, { page: page - 1 })} rel="prev">
            Previous
          </NextLink>
        ) : (
          <span className="btn btn-secondary" aria-disabled="true">
            Previous
          </span>
        )}
        {hasNext ? (
          <NextLink prefetch={false} className="btn btn-secondary" href={hrefWith(pathname, params, { page: page + 1 })} rel="next">
            Next
          </NextLink>
        ) : (
          <span className="btn btn-secondary" aria-disabled="true">
            Next
          </span>
        )}
      </div>
    </nav>
  );
}
