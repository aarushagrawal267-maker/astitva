"use client";

/**
 * The three Collaborations tabs (founder changes 10 Dec, §7), as WAI-ARIA APG tabs with automatic
 * activation: a tablist of buttons with aria-selected and aria-controls, a roving tabindex, and
 * ArrowLeft / ArrowRight (wrapping), Home and End to move between tabs. Each tabpanel holds its form
 * (its fields are focusable, so the panel itself takes no tab stop);
 * the panels stay mounted (hidden when not selected) so typed answers survive switching tabs.
 *
 * Links can open a tab directly: /collaborations?as=artisan|buyer|organisation (or #buyer). The address
 * is read through useSearchParams (so a client-side navigation is read correctly) inside a Suspense
 * boundary whose fallback is the artisan tab (the static HTML); choosing a tab rewrites ?as= in place,
 * so a shared or reloaded link opens the same tab.
 */
import { useSearchParams } from "next/navigation";
import { Suspense, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { COLLABORATION_COPY, COLLABORATION_TABS, tabFromLocation, type CollaborationTabId } from "./collaboration-fields";
import { CollaborationForm } from "./collaboration-form";

function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}
const readHash = () => window.location.hash;

/** Writes ?as=<tab> into the address without a navigation or a new history entry. */
function rememberTab(id: CollaborationTabId) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("as", id);
    if (tabFromLocation("", url.hash)) url.hash = "";
    window.history.replaceState(window.history.state, "", url);
  } catch {
    /* ignore: the tab still changes */
  }
}

/** The tabs, opened on the tab the address names. */
export function CollaborationTabs() {
  return (
    <Suspense fallback={<TabSet fromUrl={null} />}>
      <TabsFromAddress />
    </Suspense>
  );
}

function TabsFromAddress() {
  const as = useSearchParams().get("as") ?? "";
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  return <TabSet fromUrl={tabFromLocation(as ? `?as=${encodeURIComponent(as)}` : "", hash)} />;
}

function TabSet({ fromUrl }: { fromUrl: CollaborationTabId | null }) {
  const baseId = useId();
  const [chosen, setChosen] = useState<CollaborationTabId | null>(null);
  const selected: CollaborationTabId = chosen ?? fromUrl ?? "artisan";
  const setSelected = (id: CollaborationTabId) => {
    setChosen(id);
    rememberTab(id);
  };
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const panelId = (id: string) => `${baseId}-panel-${id}`;

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = COLLABORATION_TABS.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    const tab = next === null ? undefined : COLLABORATION_TABS[next];
    if (!tab) return;
    e.preventDefault();
    setSelected(tab.id);
    tabRefs.current[tab.id]?.focus();
  };

  return (
    <div className="collab-tabs" id="collaborate">
      <div role="tablist" aria-label={COLLABORATION_COPY.tablistLabel} className="collab-tabs__list">
        {COLLABORATION_TABS.map((tab, i) => {
          const isSelected = tab.id === selected;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={tabId(tab.id)}
              aria-selected={isSelected}
              aria-controls={panelId(tab.id)}
              tabIndex={isSelected ? 0 : -1}
              className="collab-tabs__tab"
              onClick={() => setSelected(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {COLLABORATION_TABS.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={panelId(tab.id)}
          aria-labelledby={tabId(tab.id)}
          hidden={tab.id !== selected}
          className="collab-tabs__panel"
          data-collab-panel={tab.id}
        >
          <CollaborationForm tab={tab} />
        </div>
      ))}
    </div>
  );
}
