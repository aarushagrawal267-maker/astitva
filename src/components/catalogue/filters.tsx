/**
 * Filters and sort (§3.3.2) as a real GET form: works without JavaScript, every state is a URL.
 * Region, Material and Maker (above 8 makers) appear only on /collections/all and Search.
 */
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/system/text-link";
import { withBasePath } from "@/lib/asset";
import type { Craft, Maker } from "@/content/types";
import { KINDS, MAKING_BANDS, PRICE_BANDS, SIZE_BANDS, SORTS, type ListingQuery } from "./listing";

export interface FiltersProps {
  action: string;
  query: ListingQuery;
  crafts: Craft[];
  makers?: Maker[];
  regions?: string[];
  materials?: string[];
  extended?: boolean;
  /** Extra hidden fields to carry (e.g. the search query). */
  hidden?: Record<string, string> | undefined;
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="cat-fieldset">
      <legend>{legend}</legend>
      <div className="cat-options">{children}</div>
    </fieldset>
  );
}

function Opt({ name, value, checked, label, hint, type = "checkbox" }: { name: string; value: string; checked: boolean; label: string; hint?: string; type?: "checkbox" | "radio" }) {
  return (
    <label className="cat-opt">
      <input type={type} name={name} value={value} defaultChecked={checked} />
      <span>
        {label}
        {hint ? <span className="cat-opt-hint"> {hint}</span> : null}
      </span>
    </label>
  );
}

export function Filters({ action, query: q, crafts, makers = [], regions = [], materials = [], extended = false, hidden = {} }: FiltersProps) {
  return (
    <details className="cat-filters" open={undefined}>
      <summary>Refine and sort</summary>
      <form action={withBasePath(action)} method="get" className="cat-filter-form" aria-label="Refine pieces">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <label className="cat-sort">
          <span>Sort</span>
          <select name="sort" defaultValue={q.sort}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <Group legend="Craft">
          {crafts.map((c) => <Opt key={c.slug} name="craft" value={c.slug} checked={q.craft.includes(c.slug)} label={c.name} hint={c.region} />)}
        </Group>
        <Group legend="Kind">
          {KINDS.map((k) => <Opt key={k.key} name="kind" value={k.key} checked={q.kind.includes(k.key)} label={k.label} />)}
          <Opt name="private" value="1" checked={q.includePrivate} label="Include pieces in private collections" />
        </Group>
        <Group legend="Price">
          {PRICE_BANDS.map((b) => <Opt key={b.key} name="price" value={b.key} checked={q.price.includes(b.key)} label={b.label} />)}
        </Group>
        <Group legend="Size">
          {SIZE_BANDS.map((b) => <Opt key={b.key} name="size" value={b.key} checked={q.size.includes(b.key)} label={b.label} />)}
        </Group>
        <Group legend="Making time">
          {MAKING_BANDS.map((b) => <Opt key={b.key} type="radio" name="making" value={b.key} checked={(q.making ?? "any") === b.key} label={b.label} />)}
        </Group>
        <Group legend="Viewing">
          <Opt name="view3d" value="1" checked={q.viewable3d} label="Can be viewed in 3D" />
        </Group>
        {extended && regions.length > 0 ? (
          <Group legend="Region">{regions.map((r) => <Opt key={r} name="region" value={r} checked={q.region.includes(r)} label={r} />)}</Group>
        ) : null}
        {extended && materials.length > 0 ? (
          <Group legend="Material">{materials.map((m) => <Opt key={m} name="material" value={m} checked={q.material.includes(m)} label={m} />)}</Group>
        ) : null}
        {extended && makers.length > 8 ? (
          <Group legend="Maker">{makers.map((m) => <Opt key={m.slug} name="maker" value={m.slug} checked={q.maker.includes(m.slug)} label={m.label} />)}</Group>
        ) : null}
        <div className="cat-filter-actions">
          <Button type="submit" variant="secondary">Show pieces</Button>
          <TextLink href={action + (hidden.q ? `?q=${encodeURIComponent(hidden.q)}` : "")}>Clear all filters</TextLink>
        </div>
      </form>
    </details>
  );
}
