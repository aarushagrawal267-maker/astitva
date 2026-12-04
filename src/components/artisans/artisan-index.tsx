"use client";
/**
 * Craft and region filters over the maker grid (§3.7). Client island: filtering is instant and
 * mirrored to the URL (?craft=&region=) so a filtered view can be shared; no motion beyond the house fade.
 */
import { useMemo, useSyncExternalStore } from "react";
import { MakerCard, type MakerCardData } from "./maker-card";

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

export function ArtisanIndex({ makers, crafts, regions }: { makers: (MakerCardData & { craftSlug: string })[]; crafts: Option[]; regions: Option[] }) {
  const search = useSyncExternalStore(subscribeUrl, searchSnapshot, () => "");
  const { craft, region } = useMemo(() => {
    const q = new URLSearchParams(search);
    return { craft: q.get("craft") ?? "", region: q.get("region") ?? "" };
  }, [search]);
  const setCraft = (value: string) => writeFilters(value, region);
  const setRegion = (value: string) => writeFilters(craft, value);

  const shown = useMemo(() => makers.filter((m) => (!craft || m.craftSlug === craft) && (!region || m.state === region)), [makers, craft, region]);

  return (
    <div>
      <form className="flex flex-wrap items-end gap-6 border-y border-line py-5" aria-label="Filter makers" onSubmit={(e) => e.preventDefault()}>
        <label className="grid gap-1">
          <span className="field-label">Craft</span>
          <span className="select-wrap">
            <select className="select" value={craft} onChange={(e) => setCraft(e.target.value)} data-testid="filter-craft">
              <option value="">All crafts</option>
              {crafts.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </span>
        </label>
        <label className="grid gap-1">
          <span className="field-label">Region</span>
          <span className="select-wrap">
            <select className="select" value={region} onChange={(e) => setRegion(e.target.value)} data-testid="filter-region">
              <option value="">All regions</option>
              {regions.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </span>
        </label>
        {craft || region ? (
          <button type="button" className="btn btn-text" onClick={() => writeFilters("", "")}>Clear filters</button>
        ) : null}
        <p className="ml-auto type-small text-text-muted" aria-live="polite" data-testid="maker-count">
          {shown.length === 1 ? "1 maker" : `${shown.length} makers`}
        </p>
      </form>

      {shown.length ? (
        <ul className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((m) => <li key={m.slug}><MakerCard maker={m} /></li>)}
        </ul>
      ) : (
        <p className="mt-10 type-body text-text-muted">No maker matches both filters yet. Try one craft or one region.</p>
      )}
    </div>
  );
}
