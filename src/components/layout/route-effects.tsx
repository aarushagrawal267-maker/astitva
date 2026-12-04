"use client";

/**
 * Route-change duties of the shell (§4.9): publish the pathname for aria-current, tell the header to
 * hold its state for 400 ms and close any menu, and move focus to the new page's H1 (tabindex=-1)
 * without scrolling, so screen-reader users land on the new content. The first render does nothing
 * but publish: on a full page load focus stays at the top of the document and the skip link remains
 * the first stop.
 *
 * Render inside <Suspense fallback={null}>: usePathname reads URL data (Cache Components).
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { publishPathname, SHELL_EVENTS } from "./route-state";

export function RouteEffects() {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    publishPathname(pathname);
    if (previous.current === null) {
      previous.current = pathname;
      return;
    }
    if (previous.current === pathname) return;
    previous.current = pathname;
    window.dispatchEvent(new CustomEvent(SHELL_EVENTS.routeChange, { detail: { pathname } }));

    // Let the new page commit, then focus its heading (never steal focus from an open dialog).
    const frame = window.requestAnimationFrame(() => {
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      const heading = document.querySelector<HTMLElement>("#main-content h1");
      if (!heading) return;
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
