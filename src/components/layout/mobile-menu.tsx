"use client";

/**
 * Mobile menu (below 1024 px; RESTRUCTURE_PLAN §1): a full-height sheet on the house Sheet (Radix
 * Dialog: focus trapped, Escape and a visible Close dismiss it, focus returns to "Menu").
 *
 * The same seven items in the same order. Collections, About Us and Contact Us expand in place (a
 * button with aria-expanded); the others are links. Then Account and Verify a piece, and the quiet preview line.
 * Navigation closes the sheet.
 */
import { useEffect, useId, useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { PREVIEW_SHORT } from "@/components/system/demo";
import { shellCopy } from "@/messages/en/shell";
import { IntentLink } from "./intent-link";
import { linkIsCurrent, SHELL_EVENTS, useCurrentPathname } from "./route-state";
import { PlusMinusGlyph } from "./shell-icons";
import { inSection, type NavItem, type NavLink } from "./types";

interface MobileMenuProps {
  items: NavItem[];
  secondary: NavLink[];
}

export function MobileMenu({ items, secondary }: MobileMenuProps) {
  const pathname = useCurrentPathname();
  const baseId = useId();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setExpanded(null);
  };

  useEffect(() => {
    const onRoute = () => {
      setOpen(false);
      setExpanded(null);
    };
    window.addEventListener(SHELL_EVENTS.routeChange, onRoute);
    return () => window.removeEventListener(SHELL_EVENTS.routeChange, onRoute);
  }, []);

  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger className="hdr-util hdr-menu-trigger" aria-haspopup="dialog">
        {shellCopy.menu}
      </SheetTrigger>
      <SheetContent title={shellCopy.menu} closeLabel={shellCopy.close} side="left" className="mnav" data-mobile-menu="">
        <nav aria-label={shellCopy.primaryNavLabel}>
          <ul className="mnav__list">
            {items.map((item) => {
              const active = inSection(pathname, item.section);
              if (item.kind === "menu" && item.expandOnMobile) {
                const isOpen = expanded === item.id;
                const listId = `${baseId}-${item.id}`;
                return (
                  <li key={item.id} className="mnav__entry">
                    <button
                      type="button"
                      className="mnav__row"
                      aria-expanded={isOpen}
                      aria-controls={listId}
                      data-active={active ? "" : undefined}
                      onClick={() => setExpanded(isOpen ? null : item.id)}
                    >
                      <span className="mnav__label">{item.label}</span>
                      <PlusMinusGlyph open={isOpen} />
                    </button>
                    <ul id={listId} className="mnav__sub" hidden={!isOpen}>
                      {item.links.map((link) => (
                        <li key={link.href} data-separator-before={link.separatorBefore ? "" : undefined}>
                          <IntentLink
                            href={link.href}
                            className="mnav__sublink"
                            aria-current={linkIsCurrent(pathname, link) ? "page" : undefined}
                            onClick={close}
                          >
                            {link.label}
                          </IntentLink>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              }
              return (
                <li key={item.id} className="mnav__entry">
                  <IntentLink
                    href={item.href}
                    className="mnav__row"
                    data-active={active ? "" : undefined}
                    aria-current={pathname === item.href ? "page" : undefined}
                    onClick={close}
                  >
                    <span className="mnav__label">
                      {item.kind === "link" && item.mark ? <span className="hdr-nav__mark">{item.mark}</span> : null}
                      {item.kind === "link" && item.mark && item.label.startsWith(`${item.mark} `) ? (
                        <>
                          {" "}
                          {item.label.slice(item.mark.length + 1)}
                        </>
                      ) : (
                        item.label
                      )}
                    </span>
                  </IntentLink>
                </li>
              );
            })}
          </ul>
        </nav>
        <ul className="mnav__secondary">
          {secondary.map((link) => (
            <li key={link.href}>
              <IntentLink href={link.href} aria-current={linkIsCurrent(pathname, link) ? "page" : undefined} onClick={close}>
                {link.label}
              </IntentLink>
            </li>
          ))}
        </ul>
        <p className="mnav__note">{PREVIEW_SHORT}</p>
      </SheetContent>
    </Sheet>
  );
}
