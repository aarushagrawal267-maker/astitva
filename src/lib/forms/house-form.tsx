"use client";
/**
 * Shared pieces for every form that emails the house (see submit.ts):
 * - the wording of the sending, thank-you and failure states;
 * - the no-JavaScript path: the same <form> posts straight to FormSubmit with hidden `_subject`, `_next`
 *   and `_captcha` fields, and FormSubmit redirects back to `_next` (this page, with `?sent=<form>`);
 * - `useReturnedFromFallback`, which shows the confirmation when the visitor comes back that way.
 *
 * With JavaScript, each form's onSubmit prevents the native post, validates, and calls submitToHouse.
 */
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { FORMSUBMIT_POST_ACTION, HOUSE_INBOX, SUBJECT_PREFIX, type HouseFormName } from "./submit";

export const SENDING_LABEL = "Sending…";
export const THANK_YOU = "Thank you — your message has reached the house.";
export const DEFAULT_REPLY = "We reply within two working days.";
export const HOUSE_EMAIL_FALLBACK = `If it is urgent, write to ${HOUSE_INBOX}.`;
/** The name of the hidden honeypot field (FormSubmit's `_honey`). */
export const HONEYPOT_FIELD = "_honey";

/**
 * Turns a response time such as "Within 2 working days" or "A call within 5 working days" into the
 * second sentence of the confirmation: "We reply within 2 working days." / "Expect a call within 5 working days."
 */
export function replySentence(responseTime: string | undefined): string {
  const text = responseTime?.trim().replace(/\.$/, "");
  if (!text) return DEFAULT_REPLY;
  const lower = text.charAt(0).toLowerCase() + text.slice(1);
  if (/^within\b/i.test(text)) return `We reply ${lower}.`;
  if (/^an? /i.test(text)) return `Expect ${lower}.`;
  return `${text}.`;
}

/** Props that make a <form> post to FormSubmit when JavaScript is not running. */
export const fallbackFormProps = { action: FORMSUBMIT_POST_ACTION, method: "post" } as const;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "";

/** The absolute URL FormSubmit redirects to after a no-JS post: this page with `?sent=<form>`. */
function useNextUrl(form: HouseFormName, anchor: string | undefined): string | undefined {
  const pathname = usePathname() ?? "/";
  if (!SITE_URL) return undefined;
  let path = pathname.replace(/^\/+/, "");
  if (path && !path.endsWith("/")) path += "/";
  return `${SITE_URL}${path}?sent=${form}${anchor ? `#${anchor}` : ""}`;
}

/**
 * Hidden fields for the no-JavaScript post: subject, return address, captcha off, table layout, the form
 * name and a honeypot. Render inside the <form>; the JavaScript path ignores all of them.
 */
export function FallbackFields({
  form,
  subject,
  anchor,
}: {
  form: HouseFormName;
  subject: string;
  anchor?: string;
}) {
  const next = useNextUrl(form, anchor);
  return (
    <>
      <input type="hidden" name="_subject" value={`${SUBJECT_PREFIX}${subject}`} />
      {next ? <input type="hidden" name="_next" value={next} /> : null}
      <input type="hidden" name="_captcha" value="false" />
      <input type="hidden" name="_template" value="table" />
      <input type="hidden" name="form" value={form} />
      <input
        type="text"
        name={HONEYPOT_FIELD}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}
      />
    </>
  );
}

/** The honeypot value from submitted FormData (empty for people). */
export function readHoneypot(data: FormData): string {
  const value = data.get(HONEYPOT_FIELD);
  return typeof value === "string" ? value : "";
}

// A tiny store over `?sent=<form>` so a confirmation can be shown, and dismissed, without an effect.
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function readSent(): string {
  try {
    return new URLSearchParams(window.location.search).get("sent") ?? "";
  } catch {
    return "";
  }
}

/** True when FormSubmit has just redirected back here after a no-JS post of this form. */
export function useReturnedFromFallback(form: HouseFormName): [returned: boolean, dismiss: () => void] {
  const sent = useSyncExternalStore(subscribe, readSent, () => "");
  const dismiss = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("sent");
      window.history.replaceState(window.history.state, "", url);
    } catch {
      /* ignore */
    }
    listeners.forEach((l) => l());
  };
  return [sent === form, dismiss];
}

const noopSubscribe = () => () => {};

/** False in the server HTML (so the no-JS form keeps native validation), true once hydrated. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
