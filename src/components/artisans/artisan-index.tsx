"use client";
/**
 * Craft and region filters over the maker grid (§3.7). Client island: filtering is instant and
 * mirrored to the URL (?craft=&region=) so a filtered view can be shared; no motion beyond the house fade.
 */
import { useEffect, useMemo, useState } from "react";
import { MakerCard, type MakerCardData } from "./maker-card";

type Option = { value: string; label: string };

export function ArtisanIndex({ makers, crafts, regions }: { makers: (MakerCardData & { craftSlug: string })[]; crafts: Option[]; regions: Option[] }) {
  const [craft, setCraft] = useState("");
  const [region, setRegion] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setCraft(q.get("craft") ?? "");
    setRegion(q.get("region") ?? "");
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (craft) q.set("craft", craft); else q.delete("craft");
    if (region) q.set("region", region); else q.delete("region");
    const s = q.toString();
    window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
  }, [craft, region]);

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
          <button type="button" className="btn btn-text" onClick={() => { setCraft(""); setRegion(""); }}>Clear filters</button>
        ) : null}
        <p className="ml-auto type-small text-text-muted" aria-live="polite" data-testid="maker-count">
          {shown.length === 1 ? "1 maker" : `${shown.length} makers`}
        </p>
      </form>

      {shown.length ? (
        <ul className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4" role="list">
          {shown.map((m) => <li key={m.slug}><MakerCard maker={m} /></li>)}
        </ul>
      ) : (
        <p className="mt-10 type-body text-text-muted">No maker matches both filters yet. Try one craft or one region.</p>
      )}
    </div>
  );
}
