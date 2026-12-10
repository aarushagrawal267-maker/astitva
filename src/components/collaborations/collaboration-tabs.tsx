"use client";

/**
 * The three Collaborations tabs (founder changes 10 Dec, §7), as WAI-ARIA APG tabs with automatic
 * activation: a tablist of buttons with aria-selected and aria-controls, a roving tabindex, and
 * ArrowLeft / ArrowRight (wrapping), Home and End to move between tabs. Each tabpanel holds its form
 * (its fields are focusable, so the panel itself takes no tab stop);
 * the panels stay mounted (hidden when not selected) so typed answers survive switching tabs.
 */
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { COLLABORATION_COPY, COLLABORATION_TABS, type CollaborationTabId } from "./collaboration-fields";
import { CollaborationForm } from "./collaboration-form";

export function CollaborationTabs() {
  const baseId = useId();
  const [selected, setSelected] = useState<CollaborationTabId>("artisan");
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
