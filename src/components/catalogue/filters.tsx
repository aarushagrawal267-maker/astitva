"use client";
/**
 * The filter bar (RESTRUCTURE_PLAN §4: craft, price, availability) and sort, as one real GET form:
 * it works without JavaScript and every state is a URL. With JavaScript, a change to a bar select
 * applies at once (client navigation, no scroll jump). Size, making time, 3D, and on /collections and
 * Search region, material and maker, sit under "More filters".
 */
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { withBasePath } from "@/lib/asset";
import type { Craft, Maker } from "@/content/types";
import { MAKING_BANDS, PRICE_BANDS, SIZE_BANDS, SORTS, type KINDS, type ListingQuery, type PriceBand } from "./listing";

export interface FiltersProps {
  action: string;
  query: ListingQuery;
  /** Remounts the "More filters" fields when the URL changes, so their defaults follow it. */
  stateKey: string;
  crafts: Craft[];
  /** Price bands that hold at least one piece of this listing. */
  priceBands: PriceBand[];
  /** Edition kinds present in this listing. */
  kinds: (typeof KINDS)[number][];
  makers?: Maker[];
  regions?: string[];
  materials?: string[];
  extended?: boolean;
  /** Extra hidden fields to carry (e.g. the search query). */
  hidden?: Record<string, string> | undefined;
}

const noop = () => () => {};
/** False in the static HTML and before hydration: the bar then shows its own Apply button. */
function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}

type BarValues = { craft: string; price: string; kind: string; sort: string };
const barValues = (q: ListingQuery): BarValues => ({ craft: q.craft[0] ?? "", price: q.price[0] ?? "", kind: q.kind[0] ?? "", sort: q.sort });

function BarSelect({ label, name, value, onChange, children }: { label: string; name: keyof BarValues; value: string; onChange: (name: keyof BarValues, value: string) => void; children: React.ReactNode }) {
  return (
    <label className="cat-bar__field" data-field={name}>
      <span className="cat-bar__label">{label}</span>
      <span className="cat-bar__control">
        <select name={name} value={value} onChange={(e) => onChange(name, e.currentTarget.value)}>
          {children}
        </select>
      </span>
    </label>
  );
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

export function Filters({ action, query: q, stateKey, crafts, priceBands, kinds, makers = [], regions = [], materials = [], extended = false, hidden = {} }: FiltersProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  const formRef = useRef<HTMLFormElement>(null);
  const moreRef = useRef<HTMLDetailsElement>(null);

  // The bar's selects follow the URL (back and forward included) and the visitor's choice at once.
  const fromUrl = barValues(q);
  const urlKey = JSON.stringify(fromUrl);
  const [seen, setSeen] = useState(urlKey);
  const [bar, setBar] = useState(fromUrl);
  if (seen !== urlKey) {
    setSeen(urlKey);
    setBar(fromUrl);
  }

  const go = (form: HTMLFormElement) => {
    const u = new URLSearchParams();
    new FormData(form).forEach((v, k) => {
      if (typeof v !== "string" || v === "") return;
      if ((k === "sort" && v === "house") || (k === "making" && v === "any")) return;
      u.append(k, v);
    });
    const s = u.toString();
    if (moreRef.current) moreRef.current.open = false;
    router.push(s ? `${action}?${s}` : action, { scroll: false });
  };

  const onBarChange = (name: keyof BarValues, value: string) => {
    setBar((b) => ({ ...b, [name]: value }));
    // The form already holds the new value while the change event runs.
    if (formRef.current) go(formRef.current);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    go(e.currentTarget);
  };

  const moreCount = [q.size.length, q.making && q.making !== "any" ? 1 : 0, q.viewable3d ? 1 : 0, q.includePrivate ? 1 : 0, q.region.length, q.material.length, q.maker.length].reduce((n, x) => n + (x ? 1 : 0), 0);

  return (
    <form ref={formRef} action={withBasePath(action)} method="get" className="cat-bar" aria-label="Refine pieces" onSubmit={onSubmit}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="cat-bar__row">
        {crafts.length > 1 ? (
          <BarSelect label="Craft" name="craft" value={bar.craft} onChange={onBarChange}>
            <option value="">All crafts</option>
            {crafts.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </BarSelect>
        ) : null}
        {priceBands.length > 1 ? (
          <BarSelect label="Price" name="price" value={bar.price} onChange={onBarChange}>
            <option value="">Any price</option>
            {(bar.price && !priceBands.some((b) => b.key === bar.price) ? [...priceBands, ...PRICE_BANDS.filter((b) => b.key === bar.price)] : priceBands).map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
          </BarSelect>
        ) : null}
        {kinds.length > 1 ? (
          <BarSelect label="Availability" name="kind" value={bar.kind} onChange={onBarChange}>
            <option value="">All pieces</option>
            {kinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
          </BarSelect>
        ) : null}

        <details ref={moreRef} className="cat-more-filters">
          <summary>
            More filters{moreCount ? <span className="cat-more-count"> ({moreCount})</span> : null}
          </summary>
          <div className="cat-panel" key={stateKey}>
            <div className="cat-panel__groups">
              <Group legend="Size">
                {SIZE_BANDS.map((b) => <Opt key={b.key} name="size" value={b.key} checked={q.size.includes(b.key)} label={b.label} />)}
              </Group>
              <Group legend="Making time">
                {MAKING_BANDS.map((b) => <Opt key={b.key} type="radio" name="making" value={b.key} checked={(q.making ?? "any") === b.key} label={b.label} />)}
              </Group>
              <Group legend="Viewing">
                <Opt name="view3d" value="1" checked={q.viewable3d} label="Can be viewed in 3D" />
                <Opt name="private" value="1" checked={q.includePrivate} label="Include pieces in private collections" />
              </Group>
              {extended && regions.length > 1 ? (
                <Group legend="Region">{regions.map((r) => <Opt key={r} name="region" value={r} checked={q.region.includes(r)} label={r} />)}</Group>
              ) : null}
              {extended && materials.length > 1 ? (
                <Group legend="Material">{materials.map((m) => <Opt key={m} name="material" value={m} checked={q.material.includes(m)} label={m} />)}</Group>
              ) : null}
              {extended && makers.length > 8 ? (
                <Group legend="Maker">{makers.map((m) => <Opt key={m.slug} name="maker" value={m.slug} checked={q.maker.includes(m.slug)} label={m.label} />)}</Group>
              ) : null}
            </div>
            <div className="cat-panel__actions">
              <Button type="submit" variant="secondary">Show pieces</Button>
            </div>
          </div>
        </details>

        <BarSelect label="Sort" name="sort" value={bar.sort} onChange={onBarChange}>
          {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </BarSelect>

        {hydrated ? null : (
          <Button type="submit" variant="secondary" className="cat-bar__apply">Apply</Button>
        )}
      </div>
    </form>
  );
}
