/** The 404 body (§4.12, §5B.15): message, a plain GET search to /search, ways forward. No JS. */
import { notFoundCopy } from "@/messages/en/shell";
import { withBasePath } from "@/lib/asset";
import { StatusPage } from "./status-page";

export function NotFoundView() {
  return (
    <StatusPage
      kicker={notFoundCopy.kicker}
      heading={notFoundCopy.heading}
      body={<p>{notFoundCopy.body}</p>}
      linksHeading={notFoundCopy.linksHeading}
      links={notFoundCopy.links}
    >
      <form action={withBasePath("/search")} method="get" role="search" className="status-page__search">
        <label htmlFor="nf-q" className="sr-only">
          {notFoundCopy.searchLabel}
        </label>
        <input id="nf-q" name="q" type="search" className="input" placeholder={notFoundCopy.searchLabel} />
        <button type="submit" className="btn btn-primary">
          {notFoundCopy.searchButton}
        </button>
      </form>
    </StatusPage>
  );
}
