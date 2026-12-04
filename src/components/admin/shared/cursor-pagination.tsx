import NextLink from "next/link";
import { hrefWith, type SearchParamsRecord } from "./search-params";

/**
 * Keyset pagination for append-only, newest-first lists (audit log, approvals): "Older" carries
 * the cursor, "Newest" returns to the first page. Filters stay in the URL.
 */
export function CursorPagination({
  pathname,
  params,
  nextCursor,
  shown,
  noun = "entries",
}: {
  pathname: string;
  params: SearchParamsRecord;
  nextCursor: string | null;
  shown: number;
  noun?: string;
}) {
  const onFirstPage = !params["cursor"];
  return (
    <nav className="admin-pagination" aria-label="Pagination">
      <p className="admin-muted">
        Showing {shown} {noun}
        {onFirstPage ? ", newest first" : ", continued"}
      </p>
      <div className="flex gap-2">
        {onFirstPage ? (
          <span className="btn btn-secondary" aria-disabled="true">
            Newest
          </span>
        ) : (
          <NextLink prefetch={false} className="btn btn-secondary" href={hrefWith(pathname, params, { cursor: null })}>
            Newest
          </NextLink>
        )}
        {nextCursor ? (
          <NextLink prefetch={false} className="btn btn-secondary" rel="next" href={hrefWith(pathname, params, { cursor: nextCursor })}>
            Older
          </NextLink>
        ) : (
          <span className="btn btn-secondary" aria-disabled="true">
            Older
          </span>
        )}
      </div>
    </nav>
  );
}
