"use client";

/** Footer client islands (§4.7.1): "Return to top" and "Cookie settings". */
import { shellCopy } from "@/messages/en/shell";
import { SHELL_EVENTS } from "./route-state";

export function ReturnToTop() {
  const onClick = () => {
    const calm = document.documentElement.getAttribute("data-motion") === "reduced";
    window.scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" });
    const heading = document.querySelector<HTMLElement>("#main h1");
    if (heading) {
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  };
  return (
    <button type="button" onClick={onClick}>
      {shellCopy.returnToTop}
    </button>
  );
}

export function CookieSettingsButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(SHELL_EVENTS.openConsent))}>
      {shellCopy.cookieSettings}
    </button>
  );
}
