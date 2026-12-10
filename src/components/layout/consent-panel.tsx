"use client";

/**
 * Cookie consent (§4.8, §17.6): a bottom panel (compact bottom-left on desktop, never over the H1)
 * with equally prominent Accept all / Reject non-essential / Choose. Categories: strictly necessary
 * (always on) and analytics. Nothing non-essential loads before a choice. The choice is kept in a
 * strictly-necessary cookie and broadcast as `astitva:consent`; `onRecord` persists a ConsentRecord with
 * the LegalDocument version once the consent module provides it. "Cookie settings" reopens the panel.
 * Non-modal: it never takes focus on its own.
 */
import NextLink from "next/link";
import { useEffect, useId, useState } from "react";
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
    <section className="consent-panel" aria-labelledby={titleId} data-consent-panel="">
      <h2 id={titleId} className="type-h4">
        {consentCopy.title}
      </h2>
      <p className="type-small mt-2">
        {consentCopy.body}{" "}
        <NextLink href={consentCopy.policyLink.href} prefetch={false} className="link">
          {consentCopy.policyLink.label}
        </NextLink>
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
          <button type="button" className="btn btn-secondary" onClick={() => setChoosing(true)}>
            {consentCopy.choose}
          </button>
        </div>
      )}
    </section>
  );
}
