import Link from "next/link";
import type { Suggestion } from "./listing";

/** Filters matching nothing (§3.3.2): one suggestion per active filter, then clear and bespoke. */
export function NoMatches({ suggestions, hrefWithout, clearHref, craftSlug }: { suggestions: Suggestion[]; hrefWithout: (key: string) => string; clearHref: string; craftSlug?: string | undefined }) {
  return (
    <section className="cat-empty" aria-labelledby="no-matches">
      <h2 id="no-matches">No pieces match all of these choices.</h2>
      <ul role="list">
        {suggestions.filter((s) => s.count > 0).map((s) => (
          <li key={s.key}>
            <Link href={hrefWithout(s.key)}>Remove &lsquo;{s.label}&rsquo; to see {s.count} {s.count === 1 ? "piece" : "pieces"}</Link>
          </li>
        ))}
      </ul>
      <p className="cat-empty-actions">
        <Link href={clearHref} className="link">Clear all filters</Link>
        <Link href={`/bespoke${craftSlug ? `?craft=${craftSlug}` : ""}`} className="link">A master can make this to your brief</Link>
      </p>
    </section>
  );
}
