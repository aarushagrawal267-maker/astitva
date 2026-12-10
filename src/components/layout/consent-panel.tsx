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
 * Non-modal: it never takes focus on its own.
 */
import NextLink from "next/link";
import { useEffect, useId, useRef, useState } from "react";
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

  // While the panel is open, reserve its height at the foot of the page (applied below 40rem in shell.css).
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

  useEffect(() => {
    const existing = parseConsent(readCookie());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the cookie is only readable after mount
    if (!existing) setVisible(true);
    const reopen = () => {
      setAnalytics(parseConsent(readCookie())?.analytics ?? false);
      setChoosing(true);
      setVisible(true);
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
    setVisible(false);
    setChoosing(false);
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
            <button type="button" className="consent-panel__choose" onClick={() => setChoosing(true)}>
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
            <input id={`${titleId}-a`} aria-label={consentCopy.analyticsLabel} type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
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
