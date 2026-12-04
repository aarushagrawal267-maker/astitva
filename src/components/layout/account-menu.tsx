"use client";

/**
 * Account menu (§4.6), desktop masthead. A disclosure: the "Account" button shows a short list of
 * links. Signed out: Sign in, Create account, Track an order. Signed in: the account sections, supplied
 * after hydration by the identity module (the header shell stays static). Unread letters show a 6 px
 * wine dot with no number; the accessible name carries the count.
 * Escape closes and returns focus; outside click and focus leaving close.
 */
import NextLink from "next/link";
import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { shellCopy } from "@/messages/en/shell";
import { signedOutAccountLinks } from "@/messages/en/navigation";
import { linkIsCurrent, SHELL_EVENTS, useCurrentPathname } from "./route-state";
import type { AccountMenuData } from "./types";

export function AccountMenu({ account, signOut }: { account?: AccountMenuData | undefined; signOut?: ReactNode }) {
  const pathname = useCurrentPathname();
  const [open, setOpen] = useState(false);
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const links = account?.links ?? signedOutAccountLinks;
  const unread = account?.unreadLetters ?? 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (e.target instanceof Node && !rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onRoute = () => setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener(SHELL_EVENTS.routeChange, onRoute);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener(SHELL_EVENTS.routeChange, onRoute);
    };
  }, [open]);

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  };

  return (
    <div ref={rootRef} className="account-menu hdr-desktop" onBlur={onBlur}>
      <button
        ref={triggerRef}
        type="button"
        className="hdr-control link-nav"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-label={unread > 0 ? shellCopy.accountUnread(unread) : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={unread > 0 ? "link-label hdr-unread" : "link-label"}>{shellCopy.account}</span>
      </button>
      <div id={`${id}-panel`} className="account-menu__panel" hidden={!open}>
        <ul aria-label={shellCopy.accountMenuLabel}>
          {links.map((link) => (
            <li key={link.href}>
              <NextLink
                href={link.href}
                prefetch={false}
                className="account-menu__link"
                aria-current={linkIsCurrent(pathname, link) ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </NextLink>
            </li>
          ))}
          {signOut ? <li>{signOut}</li> : null}
        </ul>
      </div>
    </div>
  );
}
