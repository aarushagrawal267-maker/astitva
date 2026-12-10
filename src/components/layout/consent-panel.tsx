"use client";

/**
 * Cookie consent (§4.8, §17.6): a bottom panel framed by a gold hairline. From 40rem it is a compact
 * card at bottom-left, clear of the H1 and of a piece page's buy column on the right. On phones it is
 * a short full-width strip (shorter copy, at most 28svh) and, while open, the page gains bottom padding
 * of the same height so nothing (a Place order bar, the last Collaborations tab) is left under it.
 * Accept all and Reject non-essential are equal buttons; Choose is a text button after the notice link. Categories: strictly necessary
 * (always on) and analytics. Nothing non-essential loads before a choice. The choice is kept in a
 * strictly-necessary cookie and broadcast as `astitva:consent`; `onRecord` persists a ConsentRecord with
 * the LegalDocument version once the consent module provides it. "Cookie settings" reopens the panel.
 * Non-modal: it never takes focus on its own. It is rendered straight after the skip link so Accept and
 * Reject come first in the Tab order, and while it is open the page reserves its height (shell.css) so
 * focus is never hidden behind it (WCAG 2.4.11). Escape, with focus inside, steps back: from the
 * categories to the short notice, then hides the notice for this page view without recording a choice
 * (nothing non-essential loads; it returns on the next visit, and "Cookie settings" reopens it). Focus
 * then goes back to where it was before it entered the panel; after Accept, Reject or Save it does the
 * same, falling back to <main>.
 */
import NextLink from "next/link";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { consentCopy } from "@/messages/en/shell";
import { SHELL_EVENTS } from "./route-state";

export const CONSENT_COOKIE = "astitva_consent";
export interface ConsentChoice {
  analytics: boolean;
}

export function parseConsent(raw: string | null | undefined): ConsentChoice | null {
  if (!raw) return null;
  const m = /^v1\.a([01])$/.exec(raw);
  return m ? { analytics: m[1] === "1" } : null;
}

export function serializeConsent(choice: ConsentChoice): string {
  return `v1.a${choice.analytics ? "1" : "0"}`;
}

/** Frontend-only mode: the choice lives in localStorage (cookie read as a fallback). */
function readCookie(): string | null {
  try {
    const stored = window.localStorage.getItem(CONSENT_COOKIE);
    if (stored) return stored;
  } catch {}
  const m = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`));
  return m?.[1] ?? null;
}

export function ConsentPanel({ onRecord }: { onRecord?: (choice: ConsentChoice) => Promise<void> | void }) {
  const [visible, setVisible] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const analyticsRef = useRef<HTMLInputElement>(null);
  /** The element focus came from when it entered the panel; Escape hands focus back to it. */
  const cameFrom = useRef<HTMLElement | null>(null);
  /**
   * Where focus goes after the next render. "Choose" unmounts itself when the categories open, so focus
   * moves on to the analytics switch instead of falling to <body>; stepping back returns it to "Choose".
   */
  const pendingFocus = useRef<"choose" | "analytics" | null>(null);

  /** Bumped by "Cookie settings", so a repeat request while the categories are already open still focuses. */
  const [openRequest, setOpenRequest] = useState(0);

  useEffect(() => {
    const pending = pendingFocus.current;
    pendingFocus.current = null;
    if (pending === "analytics") analyticsRef.current?.focus();
    else if (pending === "choose") chooseRef.current?.focus();
  }, [visible, choosing, openRequest]);

  // While the panel is open, reserve its height at the foot of the page (scroll-padding and body padding in shell.css).
  useEffect(() => {
    const panel = panelRef.current;
    if (!visible || !panel) return;
    const html = document.documentElement;
    const sync = () => html.style.setProperty("--consent-h", `${Math.ceil(panel.getBoundingClientRect().height)}px`);
    sync();
    html.setAttribute("data-consent-open", "");
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    observer?.observe(panel);
    return () => {
      observer?.disconnect();
      html.removeAttribute("data-consent-open");
      html.style.removeProperty("--consent-h");
    };
  }, [visible, choosing]);

  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    e.preventDefault();
    if (choosing) {
      pendingFocus.current = "choose";
      setChoosing(false);
      return;
    }
    const back = cameFrom.current;
    cameFrom.current = null;
    setVisible(false);
    if (back?.isConnected) back.focus({ preventScroll: true });
  });

  // Escape (with focus inside) steps back; remember where focus came from so it can go back there.
  useEffect(() => {
    const panel = panelRef.current;
    if (!visible || !panel) return;
    const onKey = (e: KeyboardEvent) => onEscape(e);
    const onFocusIn = (e: FocusEvent) => {
      const from = e.relatedTarget;
      if (from instanceof HTMLElement && !panel.contains(from)) cameFrom.current = from;
    };
    panel.addEventListener("keydown", onKey);
    panel.addEventListener("focusin", onFocusIn);
    return () => {
      panel.removeEventListener("keydown", onKey);
      panel.removeEventListener("focusin", onFocusIn);
    };
  }, [visible]);

  useEffect(() => {
    const existing = parseConsent(readCookie());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the cookie is only readable after mount
    if (!existing) setVisible(true);
    // "Cookie settings" is an explicit request, so focus goes to the categories it opens.
    const reopen = () => {
      if (document.activeElement instanceof HTMLElement) cameFrom.current = document.activeElement;
      pendingFocus.current = "analytics";
      setAnalytics(parseConsent(readCookie())?.analytics ?? false);
      setChoosing(true);
      setVisible(true);
      setOpenRequest((n) => n + 1);
    };
    window.addEventListener(SHELL_EVENTS.openConsent, reopen);
    return () => window.removeEventListener(SHELL_EVENTS.openConsent, reopen);
  }, []);

  const decide = (choice: ConsentChoice) => {
    try {
      window.localStorage.setItem(CONSENT_COOKIE, serializeConsent(choice));
      window.localStorage.setItem(`${CONSENT_COOKIE}_at`, new Date().toISOString());
    } catch {}
    window.dispatchEvent(new CustomEvent(SHELL_EVENTS.consent, { detail: choice }));
    void onRecord?.(choice);
    // The button that had focus unmounts with the panel: hand focus back to where it came from (e.g. the
    // footer "Cookie settings" button), or to <main>, rather than letting it fall to <body> (WCAG 2.4.3).
    const back = cameFrom.current;
    cameFrom.current = null;
    setVisible(false);
    setChoosing(false);
    if (back?.isConnected && !panelRef.current?.contains(back)) back.focus({ preventScroll: true });
    else document.getElementById("main")?.focus({ preventScroll: true });
  };

  if (!visible) return null;
  return (
    <section ref={panelRef} className="consent-panel" aria-labelledby={titleId} data-consent-panel="">
      <h2 id={titleId} className="type-h4">
        {consentCopy.title}
      </h2>
      <p className="type-small mt-2">
        <span className="consent-panel__body">{consentCopy.body}</span>
        <span className="consent-panel__body-short">{consentCopy.bodyShort}</span>{" "}
        <NextLink href={consentCopy.policyLink.href} prefetch={false} className="link">
          {consentCopy.policyLink.label}
        </NextLink>
        {choosing ? null : (
          <>
            <span aria-hidden="true"> · </span>
            <button
              ref={chooseRef}
              type="button"
              className="consent-panel__choose"
              onClick={() => {
                pendingFocus.current = "analytics";
                setChoosing(true);
              }}
            >
              {consentCopy.choose}
            </button>
          </>
        )}
      </p>
      {choosing ? (
        <fieldset className="mt-4 border-0 p-0">
          <legend className="sr-only">{consentCopy.choose}</legend>
          <label className="checkbox" htmlFor={`${titleId}-n`}>
            <input id={`${titleId}-n`} type="checkbox" checked disabled aria-label={consentCopy.necessaryLabel} />
            <span>
              <span className="block font-medium">{consentCopy.necessaryLabel}</span>
              <span className="type-small block text-text-muted">{consentCopy.necessaryHint}</span>
            </span>
          </label>
          <label className="checkbox" htmlFor={`${titleId}-a`}>
            <input ref={analyticsRef} id={`${titleId}-a`} aria-label={consentCopy.analyticsLabel} type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            <span>
              <span className="block font-medium">{consentCopy.analyticsLabel}</span>
              <span className="type-small block text-text-muted">{consentCopy.analyticsHint}</span>
            </span>
          </label>
          <div className="consent-panel__actions">
            <button type="button" className="btn btn-secondary" onClick={() => decide({ analytics })}>
              {consentCopy.save}
            </button>
          </div>
        </fieldset>
      ) : (
        <div className="consent-panel__actions">
          <button type="button" className="btn btn-secondary" onClick={() => decide({ analytics: true })}>
            {consentCopy.acceptAll}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => decide({ analytics: false })}>
            {consentCopy.rejectNonEssential}
          </button>
        </div>
      )}
    </section>
  );
}
