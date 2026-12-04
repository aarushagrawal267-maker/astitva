"use client";
/**
 * Footer newsletter ("Letters from the house"). Validates the address, then emails the house a
 * "Newsletter sign-up" through submitToHouse (src/lib/forms/submit.ts). Without JavaScript the form
 * posts straight to FormSubmit.
 */
import { useId, useState, type FormEvent } from "react";
import { FallbackFields, SENDING_LABEL, THANK_YOU, fallbackFormProps, readHoneypot, useHydrated, useReturnedFromFallback } from "@/lib/forms/house-form";
import { submitToHouse } from "@/lib/forms/submit";
import { shellCopy } from "@/messages/en/shell";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type State = { status: "idle" | "invalid" | "sending" | "done" } | { status: "failed"; error: string };

export function NewsletterForm() {
  const id = useId();
  const [state, setState] = useState<State>({ status: "idle" });
  const [returned] = useReturnedFromFallback("newsletter");
  const hydrated = useHydrated();

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state.status === "sending") return;
    const data = new FormData(e.currentTarget);
    const raw = data.get("email");
    const email = typeof raw === "string" ? raw.trim() : "";
    if (!EMAIL_PATTERN.test(email)) {
      setState({ status: "invalid" });
      return;
    }
    setState({ status: "sending" });
    const sent = await submitToHouse({
      form: "newsletter",
      subject: "Newsletter sign-up",
      fields: { email },
      replyTo: email,
      honeypot: readHoneypot(data),
    });
    setState(sent.ok ? { status: "done" } : { status: "failed", error: sent.error });
  };

  const sending = state.status === "sending";
  const message = state.status === "invalid" ? "Enter an email address in the form name@example.com." : state.status === "failed" ? state.error : null;

  return (
    <section className="news" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="ftr__heading">
        {shellCopy.newsletterHeading}
      </h2>
      <p className="news__intro">{shellCopy.newsletterIntro}</p>
      {state.status === "done" || returned ? (
        <p className="news__done" role="status">
          {THANK_YOU} We will write when a new craft or maker joins the house.
        </p>
      ) : (
        <form className="news__form" {...fallbackFormProps} noValidate={hydrated} onSubmit={(e) => void onSubmit(e)}>
          <FallbackFields form="newsletter" subject="Newsletter sign-up" />
          <label htmlFor={`${id}-email`} className="sr-only">
            Email address
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="Email address"
            className="news__input"
            aria-invalid={state.status === "invalid" || undefined}
            aria-describedby={message ? `${id}-err` : undefined}
          />
          <button type="submit" className="news__submit" disabled={sending} aria-busy={sending || undefined}>
            {sending ? SENDING_LABEL : "Subscribe"}
          </button>
          {message ? (
            <p id={`${id}-err`} className="news__error" role="alert">
              {message}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
