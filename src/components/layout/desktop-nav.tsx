"use client";

/**
 * Primary navigation for 1024 px and up (founder changes 10 Dec, §3): Home · Collections · Makers ·
 * 3D Viewing Room · Collaborations · About Us · Contact Us. Collections, About Us and Contact Us open a
 * simple text dropdown; the others are links.
 *
 * Disclosure navigation (WAI-ARIA APG "disclosure navigation menu"):
 * - Each dropdown trigger is a <button aria-expanded aria-controls>. Enter, Space or click toggles it.
 * - ArrowDown / ArrowUp on a trigger opens its list and focuses the first / last link.
 * - ArrowLeft / ArrowRight, Home and End move between the top-level items.
 * - Inside a list, ArrowDown / ArrowUp move between links (wrapping), Home / End jump to the ends.
 * - Escape closes the list and returns focus to its trigger (a list opened by hover closes on Escape
 *   wherever focus is; WCAG 1.4.13). Tab moves on as normal; focus leaving the
 *   item closes its list. An outside click or a route change closes it too.
 * - With a fine pointer, hovering an item opens its list after a short intent delay and leaving it
 *   closes it after a short grace period.
 *
 * The lists are server-rendered (hidden) so every link is in the HTML; `hidden` keeps closed lists out
 * of the tab order and the accessibility tree. The active section carries a 1 px --accent underline.
 */
import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { IntentLink } from "./intent-link";
import { linkIsCurrent, SHELL_EVENTS, useCurrentPathname } from "./route-state";
import { ChevronDownGlyph } from "./shell-icons";
import { inSection, type NavDirect, type NavItem, type NavMenu } from "./types";

export const HOVER_INTENT_MS = 120;
export const HOVER_LEAVE_MS = 200;

function finePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/** "3D Viewing Room" with mark "3D": the mark is set small, the rest as the label. */
function ItemLabel({ item }: { item: NavItem }) {
  const mark = item.kind === "link" ? item.mark : undefined;
  if (!mark || !item.label.startsWith(`${mark} `)) return <span className="hdr-nav__label">{item.label}</span>;
  return (
    <>
      <span className="hdr-nav__mark">{mark}</span>{" "}
      <span className="hdr-nav__label">{item.label.slice(mark.length + 1)}</span>
    </>
  );
}

export function DesktopNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = useCurrentPathname();
  const baseId = useId();
  const [openId, setOpenId] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const leaveTimer = useRef<number | undefined>(undefined);
  const pendingFocus = useRef<"first" | "last" | null>(null);

  const triggerId = (id: string) => `${baseId}-${id}-trigger`;
  const panelId = (id: string) => `${baseId}-${id}-list`;

  const clearTimers = () => {
    window.clearTimeout(hoverTimer.current);
    window.clearTimeout(leaveTimer.current);
  };

  const openRef = useRef<string | null>(null);
  useEffect(() => {
    openRef.current = openId;
  }, [openId]);

  const close = useCallback((returnFocus = false) => {
    clearTimers();
    const current = openRef.current;
    setOpenId(null);
    if (current && returnFocus) document.getElementById(triggerId(current))?.focus();
    // triggerId only depends on baseId, stable for the component's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Move focus into a list that was opened from the keyboard, once it is visible.
  useEffect(() => {
    if (!openId || !pendingFocus.current) return;
    const links = document.getElementById(panelId(openId))?.querySelectorAll<HTMLElement>("a");
    if (links?.length) (pendingFocus.current === "first" ? links[0] : links[links.length - 1])?.focus();
    pendingFocus.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  // Reflect an open list on <html> so the header never hides while it is open.
  useEffect(() => {
    const html = document.documentElement;
    if (openId) html.setAttribute("data-menu-open", openId);
    else html.removeAttribute("data-menu-open");
  }, [openId]);

  useEffect(() => {
    if (!openId) return;
    const onPointer = (e: PointerEvent) => {
      if (e.target instanceof Node && !navRef.current?.contains(e.target)) close();
    };
    const onRoute = () => close();
    // WCAG 1.4.13: a list opened by hover must also be dismissable without moving the pointer, so Escape
    // closes it wherever focus is. An Escape the item handlers already handled (focus on the open
    // trigger or in its list, which return focus to the trigger) arrives defaultPrevented; anywhere
    // else focus stays where it is.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener(SHELL_EVENTS.routeChange, onRoute);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(SHELL_EVENTS.routeChange, onRoute);
    };
  }, [openId, close]);

  useEffect(
    () => () => {
      clearTimers();
      document.documentElement.removeAttribute("data-menu-open");
    },
    [],
  );

  const topLevel = (): HTMLElement[] =>
    Array.from(navRef.current?.querySelectorAll<HTMLElement>("[data-top-item]") ?? []);

  const moveTop = (from: HTMLElement, key: string) => {
    const all = topLevel();
    const i = all.indexOf(from);
    if (i < 0) return;
    const next =
      key === "Home" ? all[0] : key === "End" ? all[all.length - 1] : all[(i + (key === "ArrowRight" ? 1 : -1) + all.length) % all.length];
    if (openId) close();
    next?.focus();
  };

  const onTopKeyDown = (e: KeyboardEvent<HTMLElement>, menu?: NavMenu) => {
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      moveTop(e.currentTarget, e.key);
      return;
    }
    if (!menu) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      pendingFocus.current = e.key === "ArrowDown" ? "first" : "last";
      if (openId === menu.id) {
        const links = document.getElementById(panelId(menu.id))?.querySelectorAll<HTMLElement>("a");
        if (links?.length) (e.key === "ArrowDown" ? links[0] : links[links.length - 1])?.focus();
        pendingFocus.current = null;
      } else {
        clearTimers();
        setOpenId(menu.id);
      }
    } else if (e.key === "Escape" && openId === menu.id) {
      e.preventDefault();
      close(true);
    }
  };

  const onLinkKeyDown = (e: KeyboardEvent<HTMLAnchorElement>) => {
    const list = e.currentTarget.closest("ul");
    const links = Array.from(list?.querySelectorAll<HTMLElement>("a") ?? []);
    const i = links.indexOf(e.currentTarget);
    let next: HTMLElement | undefined;
    if (e.key === "ArrowDown") next = links[(i + 1) % links.length];
    else if (e.key === "ArrowUp") next = links[(i - 1 + links.length) % links.length];
    else if (e.key === "Home") next = links[0];
    else if (e.key === "End") next = links[links.length - 1];
    else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
      return;
    }
    if (next) {
      e.preventDefault();
      next.focus();
    }
  };

  const onItemBlur = (e: FocusEvent<HTMLLIElement>, id: string) => {
    const to = e.relatedTarget;
    if (openId === id && (!(to instanceof Node) || !e.currentTarget.contains(to))) close();
  };

  const onItemPointerEnter = (id: string) => {
    if (!finePointer()) return;
    window.clearTimeout(leaveTimer.current);
    if (openId === id) return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setOpenId(id), openId ? 0 : HOVER_INTENT_MS);
  };

  const onItemPointerLeave = (id: string) => {
    if (!finePointer()) return;
    window.clearTimeout(hoverTimer.current);
    if (openId === id) leaveTimer.current = window.setTimeout(() => close(), HOVER_LEAVE_MS);
  };

  const renderLink = (item: NavDirect) => {
    const active = inSection(pathname, item.section);
    return (
      <li key={item.id} className="hdr-nav__entry">
        <IntentLink
          href={item.href}
          className="hdr-nav__item"
          data-top-item=""
          data-active={active ? "" : undefined}
          data-marked={item.mark ? "" : undefined}
          aria-current={pathname === item.href ? "page" : undefined}
          onKeyDown={(e) => onTopKeyDown(e)}
          onPointerEnter={() => {
            if (openId && finePointer()) close();
          }}
        >
          <ItemLabel item={item} />
        </IntentLink>
      </li>
    );
  };

  const renderMenu = (menu: NavMenu) => {
    const open = openId === menu.id;
    const active = inSection(pathname, menu.section);
    const hasMeta = menu.links.some((l) => l.meta);
    return (
      <li
        key={menu.id}
        className="hdr-nav__entry"
        data-open={open ? "" : undefined}
        onPointerEnter={() => onItemPointerEnter(menu.id)}
        onPointerLeave={() => onItemPointerLeave(menu.id)}
        onBlur={(e) => onItemBlur(e, menu.id)}
      >
        <button
          type="button"
          id={triggerId(menu.id)}
          className="hdr-nav__item"
          data-top-item=""
          data-active={active ? "" : undefined}
          aria-expanded={open}
          aria-controls={panelId(menu.id)}
          onClick={() => {
            clearTimers();
            setOpenId(open ? null : menu.id);
          }}
          onKeyDown={(e) => onTopKeyDown(e, menu)}
        >
          <ItemLabel item={menu} />
          <ChevronDownGlyph className="hdr-nav__chevron" width={14} height={14} />
        </button>
        <div id={panelId(menu.id)} className="hdr-dd" data-menu={menu.id} data-meta={hasMeta ? "" : undefined} hidden={!open}>
          <ul className="hdr-dd__list" aria-labelledby={triggerId(menu.id)}>
            {menu.links.map((link) => (
              <li key={link.href} data-separator-before={link.separatorBefore ? "" : undefined}>
                <IntentLink
                  href={link.href}
                  className="hdr-dd__link"
                  data-landing={link.landing || link.href === menu.href ? "" : undefined}
                  aria-current={linkIsCurrent(pathname, link) ? "page" : undefined}
                  onKeyDown={onLinkKeyDown}
                  onClick={() => close()}
                >
                  <span className="hdr-dd__label">{link.label}</span>
                  {link.meta ? <span className="hdr-dd__meta">{link.meta}</span> : null}
                </IntentLink>
              </li>
            ))}
          </ul>
        </div>
      </li>
    );
  };

  return (
    <nav ref={navRef} aria-label={label} className="hdr-nav">
      <ul className="hdr-nav__list">{items.map((item) => (item.kind === "link" ? renderLink(item) : renderMenu(item)))}</ul>
    </nav>
  );
}
