"use client";

/**
 * The 52 px nav row and its folio menus (§4.1.1, §4.2, §4.2.1, §5B.5), for 1024 px and up.
 *
 * Disclosure navigation (WAI-ARIA APG): each menu is a button with aria-expanded/aria-controls that
 * shows a full-width panel; direct items are plain links. Opens on click, Enter or Space, and on
 * hover-intent (200 ms) only for `(hover: hover) and (pointer: fine)`. Closes on Escape (focus returns
 * to the trigger), outside click, focus leaving the header, hover leaving (when it was opened by
 * hover), a scroll of more than 40 px, and navigation. Only one panel is open at a time; switching is
 * a 160 ms content fade, closing a 180 ms clip.
 *
 * Panels are server-rendered (hidden) so every menu link is in the HTML for crawlers; `hidden` keeps
 * closed panels out of the tab order and the accessibility tree.
 */
import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { IntentLink } from "./intent-link";
import { MenuFolio } from "./menu-folio";
import { isCurrentPath, SHELL_EVENTS, useCurrentPathname } from "./route-state";
import type { NavItem, NavMenu } from "./types";

export const HOVER_INTENT_MS = 200;
export const HOVER_LEAVE_MS = 240;
export const CLOSE_MS = 180;
export const SCROLL_CLOSE_PX = 40;

type PanelState = "open" | "switch" | "closing";

interface DesktopNavProps {
  items: NavItem[];
  /** Shown at the left of the row in the lintel only (the monogram home link). */
  lintelStart?: ReactNode;
  /** Shown at the right of the row in the lintel only (compact Search and Bag). */
  lintelEnd?: ReactNode;
  label: string;
}

function finePointer(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function DesktopNav({ items, lintelStart, lintelEnd, label }: DesktopNavProps) {
  const pathname = useCurrentPathname();
  const baseId = useId();
  const [openId, setOpenId] = useState<string | null>(null);
  const [panelState, setPanelState] = useState<PanelState>("open");
  const [closingId, setClosingId] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const openedByHover = useRef(false);
  const hoverTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);
  const scrollStart = useRef(0);

  const panelId = (menu: NavMenu) => `${baseId}-${menu.id}-panel`;
  const triggerId = (menu: NavMenu) => `${baseId}-${menu.id}-trigger`;

  const clearTimers = () => {
    window.clearTimeout(hoverTimer.current);
    window.clearTimeout(closeTimer.current);
  };

  const open = useCallback(
    (id: string, byHover: boolean) => {
      clearTimers();
      openedByHover.current = byHover;
      scrollStart.current = window.scrollY;
      setClosingId(null);
      setPanelState(openId && openId !== id ? "switch" : "open");
      setOpenId(id);
    },
    [openId],
  );

  const close = useCallback(
    (returnFocusTo?: string) => {
      clearTimers();
      if (!openId) return;
      const closing = openId;
      setOpenId(null);
      setClosingId(closing);
      closeTimer.current = window.setTimeout(() => setClosingId(null), CLOSE_MS);
      if (returnFocusTo) document.getElementById(returnFocusTo)?.focus();
    },
    [openId],
  );

  // Reflect the open menu on <html> (backdrop, header never hides) and on the header (solid ground).
  useEffect(() => {
    const html = document.documentElement;
    const header = navRef.current?.closest("[data-site-header]");
    if (openId) {
      html.setAttribute("data-menu-open", openId);
      header?.setAttribute("data-menu-open", "");
    } else {
      html.removeAttribute("data-menu-open");
      header?.removeAttribute("data-menu-open");
    }
  }, [openId]);

  useEffect(() => () => document.documentElement.removeAttribute("data-menu-open"), []);

  // Escape, outside click, scroll > 40 px, route change.
  useEffect(() => {
    if (!openId) return;
    const menu = items.find((i): i is NavMenu => i.kind === "menu" && i.id === openId);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menu) {
        e.stopPropagation();
        close(triggerId(menu));
      }
    };
    const onPointer = (e: PointerEvent) => {
      const header = navRef.current?.closest("[data-site-header]");
      if (header && e.target instanceof Node && !header.contains(e.target)) close();
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - scrollStart.current) > SCROLL_CLOSE_PX) close();
    };
    const onRoute = () => close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener(SHELL_EVENTS.routeChange, onRoute);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener(SHELL_EVENTS.routeChange, onRoute);
    };
    // triggerId is derived from baseId, stable for the component's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, items, close]);

  useEffect(() => clearTimers, []);

  const onTriggerPointerEnter = (menu: NavMenu) => {
    if (!finePointer()) return;
    window.clearTimeout(hoverTimer.current);
    window.clearTimeout(closeTimer.current);
    if (openId === menu.id) return;
    hoverTimer.current = window.setTimeout(() => open(menu.id, true), openId ? 0 : HOVER_INTENT_MS);
  };

  const onRowPointerLeave = () => {
    window.clearTimeout(hoverTimer.current);
    if (openId && openedByHover.current && finePointer()) {
      closeTimer.current = window.setTimeout(() => close(), HOVER_LEAVE_MS);
    }
  };

  const onRowPointerEnter = () => window.clearTimeout(closeTimer.current);

  // Focus leaving the nav (and its panels) closes the menu.
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    const next = e.relatedTarget;
    if (openId && (!(next instanceof Node) || !e.currentTarget.contains(next))) close();
  };

  const menus = items.filter((i): i is NavMenu => i.kind === "menu");

  return (
    <nav
      ref={navRef}
      aria-label={label}
      className="site-nav"
      onPointerEnter={onRowPointerEnter}
      onPointerLeave={onRowPointerLeave}
      onBlur={onBlur}
    >
      <div className="site-header__row site-nav__row container-content">
        <div className="site-nav__lintel site-nav__lintel--start">{lintelStart}</div>
        <ul className="site-nav__list">
          {items.map((item) => {
            if (item.kind === "link") {
              const isCurrent = isCurrentPath(pathname, item.href, true);
              return (
                <li key={item.id}>
                  <IntentLink
                    href={item.href}
                    className="site-nav__item link-nav"
                    aria-current={isCurrent ? "page" : undefined}
                    onPointerEnter={() => {
                      window.clearTimeout(hoverTimer.current);
                      if (openId && openedByHover.current) close();
                    }}
                  >
                    <span className="link-label">{item.label}</span>
                  </IntentLink>
                </li>
              );
            }
            const expanded = openId === item.id;
            const inSection = isCurrentPath(pathname, item.href, true);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  id={triggerId(item)}
                  className="site-nav__item link-nav"
                  aria-expanded={expanded}
                  aria-controls={panelId(item)}
                  data-current-section={inSection ? "" : undefined}
                  onClick={() => (expanded ? close() : open(item.id, false))}
                  onPointerEnter={() => onTriggerPointerEnter(item)}
                  onPointerLeave={() => window.clearTimeout(hoverTimer.current)}
                >
                  <span className="link-label">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="site-nav__lintel site-nav__lintel--end">{lintelEnd}</div>
      </div>
      {menus.map((menu) => {
        const isOpen = openId === menu.id;
        const isClosing = closingId === menu.id;
        return (
          <div
            key={menu.id}
            id={panelId(menu)}
            className="folio"
            hidden={!isOpen && !isClosing}
            data-state={isOpen ? panelState : isClosing ? "closing" : undefined}
            data-menu={menu.id}
          >
            <MenuFolio menu={menu} pathname={pathname} onNavigate={() => close()} />
          </div>
        );
      })}
    </nav>
  );
}
