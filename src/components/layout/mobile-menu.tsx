"use client";

/**
 * Mobile menu (below 1024 px; §4.1, §4.1.1, §5B.5): a full-screen drill-in sheet on the house Sheet
 * (Radix Dialog: focus trapped, Escape and a visible Close dismiss it, focus returns to "Menu").
 *
 * Level 1 lists the nav items in serif 32 px (28 px below 400 px) on 64 px rows, then Verify a piece,
 * Contact and Viewing preferences; a sticky bottom row holds ship-to and Account. Level 2 slides in
 * (280 ms) with "All menus", the section heading (focused), the landing link, its links and the plate.
 * The hidden level is inert; returning moves focus back to the row that opened it.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ViewingPreferencesSheet } from "@/components/ui/viewing-preferences";
import { DemoBadge } from "@/components/ui/demo-badge";
import { shellCopy } from "@/messages/en/shell";
import { FolioPlate } from "./menu-folio";
import { IntentLink } from "./intent-link";
import { isCurrentPath, linkIsCurrent, SHELL_EVENTS, useCurrentPathname } from "./route-state";
import { ArrowLeftGlyph, ChevronRightGlyph } from "./shell-icons";
import type { NavItem, NavLink, NavMenu } from "./types";

interface MobileMenuProps {
  items: NavItem[];
  secondary: NavLink[];
  /** Ship-to selector for the sticky bottom row (§4.5), when the commerce module provides it. */
  shipTo?: ReactNode;
  accountHref?: string;
}

export function MobileMenu({ items, secondary, shipTo, accountHref = "/account" }: MobileMenuProps) {
  const pathname = useCurrentPathname();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [firstOpen, setFirstOpen] = useState(true);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const originRow = useRef<string | null>(null);
  const levelOneRef = useRef<HTMLDivElement>(null);

  const active = items.find((i): i is NavMenu => i.kind === "menu" && i.id === activeId) ?? null;

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setActiveId(null);
      if (firstOpen) setFirstOpen(false);
    }
  };

  // Navigation closes the sheet.
  useEffect(() => {
    const onRoute = () => onOpenChange(false);
    window.addEventListener(SHELL_EVENTS.routeChange, onRoute);
    return () => window.removeEventListener(SHELL_EVENTS.routeChange, onRoute);
  });

  // Focus follows the drill: the level heading on the way in, the originating row on the way out.
  useEffect(() => {
    if (!open) return;
    if (activeId) {
      headingRef.current?.focus();
    } else if (originRow.current) {
      const row = levelOneRef.current?.querySelector<HTMLElement>(`[data-row="${originRow.current}"]`);
      row?.focus();
      originRow.current = null;
    }
  }, [activeId, open]);

  const drillIn = (menu: NavMenu) => {
    originRow.current = menu.id;
    setActiveId(menu.id);
  };

  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger className="hdr-control hdr-mobile" aria-haspopup="dialog">
        {shellCopy.menu}
      </SheetTrigger>
      <SheetContent
        title={shellCopy.menu}
        closeLabel={shellCopy.close}
        side="left"
        className="mobile-sheet"
        data-first-open={firstOpen ? "" : undefined}
        data-mobile-menu=""
      >
        <div className="mobile-sheet__body">
          <div className="mobile-sheet__levels">
            <div ref={levelOneRef} className="mobile-level" data-level="1" data-active={active ? "false" : "true"} inert={active !== null}>
              <nav aria-label={shellCopy.primaryNavLabel}>
                <ul className="mobile-primary">
                  {items.map((item, i) =>
                    item.kind === "menu" ? (
                      <li key={item.id} style={{ "--i": i } as CSSProperties}>
                        <button
                          type="button"
                          className="mobile-primary__row"
                          data-row={item.id}
                          aria-current={isCurrentPath(pathname, item.href, true) ? "true" : undefined}
                          onClick={() => drillIn(item)}
                        >
                          <span className="mobile-primary__text">{item.label}</span>
                          <ChevronRightGlyph />
                        </button>
                      </li>
                    ) : (
                      <li key={item.id} style={{ "--i": i } as CSSProperties}>
                        <IntentLink
                          href={item.href}
                          className="mobile-primary__row"
                          aria-current={isCurrentPath(pathname, item.href, true) ? "page" : undefined}
                          onClick={close}
                        >
                          <span className="mobile-primary__text">
                            <span>{item.label}</span>
                            {item.description ? <span className="mobile-primary__description">{item.description}</span> : null}
                          </span>
                        </IntentLink>
                      </li>
                    ),
                  )}
                </ul>
              </nav>
              <ul className="mobile-secondary">
                {secondary.map((link) => (
                  <li key={link.href}>
                    <IntentLink href={link.href} aria-current={linkIsCurrent(pathname, link) ? "page" : undefined} onClick={close}>
                      {link.label}
                    </IntentLink>
                  </li>
                ))}
                <li>
                  <ViewingPreferencesSheet trigger={<button type="button">{shellCopy.viewingPreferences}</button>} />
                </li>
              </ul>
            </div>

            <div className="mobile-level" data-level="2" data-active={active ? "true" : "false"} inert={active === null}>
              {active ? <LevelTwo menu={active} pathname={pathname} headingRef={headingRef} onBack={() => setActiveId(null)} onNavigate={close} /> : null}
            </div>
          </div>

          <div className="mobile-sheet__foot">
            {shipTo ?? <span />}
            <IntentLink href={accountHref} className="hdr-control" onClick={close}>
              {shellCopy.account}
            </IntentLink>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function LevelTwo({
  menu,
  pathname,
  headingRef,
  onBack,
  onNavigate,
}: {
  menu: NavMenu;
  pathname: string | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onBack: () => void;
  onNavigate: () => void;
}) {
  const showEmpty = Boolean(menu.emptyText) && menu.groups.every((g) => g.links.length === 0);
  const described = menu.layout === "described";
  const plate = menu.feature?.image ?? menu.plate;
  return (
    <>
      <button type="button" className="mobile-back" onClick={onBack}>
        <ArrowLeftGlyph />
        {shellCopy.allMenus}
      </button>
      <h2 ref={headingRef} tabIndex={-1} className="mobile-level__heading">
        {menu.label}
      </h2>
      <IntentLink href={menu.landing.href} className="link-standalone" onClick={onNavigate}>
        <span className="link-label">{menu.landing.label}</span>
      </IntentLink>

      {showEmpty ? (
        <p className="type-body-l mt-8 max-w-[34ch] text-ink">{menu.emptyText}</p>
      ) : (
        menu.groups.map((group) => (
          <section key={group.heading} className="mobile-group" aria-label={group.heading}>
            {described ? null : <p className="type-label">{group.heading}</p>}
            {group.links.length === 0 ? (
              <p className="type-small mt-2 text-teak">{group.emptyText}</p>
            ) : (
              <ul className="mobile-group__links">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <IntentLink
                      href={link.href}
                      className="mobile-group__link"
                      aria-current={linkIsCurrent(pathname, link) ? "page" : undefined}
                      onClick={onNavigate}
                    >
                      <span>
                        {link.label}
                        {link.isDemo ? <DemoBadge className="ms-2" /> : null}
                      </span>
                      {link.description || link.meta ? (
                        <span className="mobile-group__line">{link.description ?? link.meta}</span>
                      ) : null}
                    </IntentLink>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))
      )}

      {menu.comingLine ? <p className="type-small mt-6 text-teak">{menu.comingLine}</p> : null}

      {menu.extraLinks?.length ? (
        <ul className="mobile-secondary">
          {menu.extraLinks.map((link) => (
            <li key={link.href}>
              <IntentLink href={link.href} onClick={onNavigate}>
                {link.label}
              </IntentLink>
            </li>
          ))}
        </ul>
      ) : null}

      {menu.feature ? (
        <section className="mobile-group" aria-label={menu.feature.title}>
          <p className="type-h4">{menu.feature.title}</p>
          {menu.feature.description ? <p className="type-small mt-1 text-teak">{menu.feature.description}</p> : null}
          <ul className="mobile-secondary mt-2">
            {menu.feature.links.map((link) => (
              <li key={link.href}>
                <IntentLink href={link.href} onClick={onNavigate}>
                  {link.label}
                </IntentLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {plate ? (
        <div className="mt-10 max-w-[22rem]">
          <FolioPlate plate={plate} />
        </div>
      ) : null}
    </>
  );
}
