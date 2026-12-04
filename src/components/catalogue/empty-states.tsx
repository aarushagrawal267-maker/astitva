import { TextLink } from "@/components/system/text-link";
import type { Suggestion } from "./listing";

/** Filters matching nothing (§3.3.2): one suggestion per active filter, then clear and bespoke. */
export function NoMatches({ suggestions, hrefWithout, clearHref, craftSlug }: { suggestions: Suggestion[]; hrefWithout: (key: string) => string; clearHref: string; craftSlug?: string | undefined }) {
  return (
    <div className="cat-empty">
      <h3 id="no-matches" className="type-h3">No pieces match all of these choices.</h3>
      <ul>
        {suggestions.filter((s) => s.count > 0).map((s) => (
          <li key={s.key}>
            <TextLink href={hrefWithout(s.key)}>Remove &lsquo;{s.label}&rsquo; to see {s.count} {s.count === 1 ? "piece" : "pieces"}</TextLink>
          </li>
        ))}
      </ul>
      <p className="cat-empty-actions">
        <TextLink href={clearHref}>Clear all filters</TextLink>
        <TextLink href={`/bespoke${craftSlug ? `?craft=${craftSlug}` : ""}`}>A master can make this to your brief</TextLink>
      </p>
    </div>
  );
}
