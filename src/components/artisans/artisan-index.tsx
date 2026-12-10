"use client";
/**
 * Craft and region filters over the maker grid (§3.7). Client island: filtering is instant and
 * mirrored to the URL (?craft=&region=) so a filtered view can be shared; no motion beyond the house fade.
 */
import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { CardGrid } from "@/components/system/card-grid";
import { Button } from "@/components/ui/button";
import { MakerCard, type MakerCardData } from "./maker-card";
import "@/components/catalogue/catalogue.css";

type Option = { value: string; label: string };

/* The URL is the filter state: read with useSyncExternalStore, written with history.replaceState. */
const urlListeners = new Set<() => void>();
function subscribeUrl(listener: () => void) {
  urlListeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    urlListeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}
const searchSnapshot = () => window.location.search;

function writeFilters(craft: string, region: string) {
  const q = new URLSearchParams(window.location.search);
  if (craft) q.set("craft", craft); else q.delete("craft");
  if (region) q.set("region", region); else q.delete("region");
  const s = q.toString();
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${s ? `?${s}` : ""}${window.location.hash}`);
  for (const listener of urlListeners) listener();
}

const GROUPS = [
  { key: "house", title: "The house's workshops", intro: "The workshops that made the pieces in the house now. Regions are added once confirmed." },
  { key: "demo", title: "Demonstration workshops", intro: "Illustrations of how a maker's record will read. These are not real makers." },
] as const;

function BarSelect({ label, value, onChange, testId, children }: { label: string; value: string; onChange: (v: string) => void; testId: string; children: ReactNode }) {
  return (
    <label className="cat-bar__field">
      <span className="cat-bar__label">{label}</span>
      <span className="cat-bar__control">
        <select value={value} onChange={(e) => onChange(e.currentTarget.value)} data-testid={testId}>
          {children}
        </select>
      </span>
    </label>
  );
}

export function ArtisanIndex({ makers, crafts, regions }: { makers: (MakerCardData & { craftSlug: string })[]; crafts: Option[]; regions: Option[] }) {
  const search = useSyncExternalStore(subscribeUrl, searchSnapshot, () => "");
  const { craft, region } = useMemo(() => {
    const q = new URLSearchParams(search);
    return { craft: q.get("craft") ?? "", region: q.get("region") ?? "" };
  }, [search]);
  const setCraft = (value: string) => writeFilters(value, region);
  const setRegion = (value: string) => writeFilters(craft, value);

  const shown = useMemo(() => makers.filter((m) => (!craft || m.craftSlug === craft) && (!region || m.state === region)), [makers, craft, region]);
  const groups = GROUPS.map((g) => ({ ...g, makers: shown.filter((m) => (g.key === "house") === Boolean(m.isHouseWorkshop)) })).filter((g) => g.makers.length);

  return (
    <div>
      <form className="cat-bar" aria-label="Filter makers" onSubmit={(e) => e.preventDefault()}>
        <div className="cat-bar__row">
          <BarSelect label="Craft" value={craft} onChange={setCraft} testId="filter-craft">
            <option value="">All crafts</option>
            {crafts.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </BarSelect>
          <BarSelect label="Region" value={region} onChange={setRegion} testId="filter-region">
            <option value="">All regions</option>
            {regions.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </BarSelect>
          <p className="cat-bar__field m-0 self-end type-small text-text-muted lg:ml-auto" aria-live="polite" data-testid="maker-count">
            {shown.length === 1 ? "1 workshop" : `${shown.length} workshops`}
          </p>
          {craft || region ? (
            <Button type="button" variant="secondary" className="cat-bar__apply" onClick={() => writeFilters("", "")}>Clear filters</Button>
          ) : null}
        </div>
      </form>

      {groups.length ? (
        groups.map((g, gi) => (
          <div key={g.key} className="mt-12 first:mt-10">
            <h3 className="type-h3 m-0 text-heading">{g.title}</h3>
            <p className="mt-2 mb-0 max-w-[60ch] type-small text-text-muted">{g.intro}</p>
            <CardGrid className="mt-6" aria-label={g.title}>
              {g.makers.map((m, i) => <MakerCard key={m.slug} maker={m} priority={gi === 0 && i < 4} />)}
            </CardGrid>
          </div>
        ))
      ) : (
        <p className="mt-10 type-body text-text-muted">No maker matches both filters yet. Try one craft or one region.</p>
      )}
    </div>
  );
}
