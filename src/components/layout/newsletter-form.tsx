"use client";
/**
 * Footer newsletter ("Letters from the house"). FRONTEND-ONLY MODE: the form validates and shows its
 * success state, and says plainly that nothing is sent from the preview.
 */
import { useId, useState, type FormEvent } from "react";
import { shellCopy } from "@/messages/en/shell";

export function NewsletterForm() {
  const id = useId();
  const [state, setState] = useState<"idle" | "error" | "done">("idle");

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email");
    setState(typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "done" : "error");
  };

  return (
    <section className="news" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="ftr__heading">
        {shellCopy.newsletterHeading}
      </h2>
      <p className="news__intro">{shellCopy.newsletterIntro}</p>
      {state === "done" ? (
        <p className="news__done" role="status">
          Thank you. In this preview no letter is sent and your address is not stored.
        </p>
      ) : (
        <form className="news__form" noValidate onSubmit={onSubmit}>
          <label htmlFor={`${id}-email`} className="sr-only">
            Email address
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Email address"
            className="news__input"
            aria-invalid={state === "error" || undefined}
            aria-describedby={state === "error" ? `${id}-err` : undefined}
          />
          <button type="submit" className="news__submit">
            Subscribe
          </button>
          {state === "error" ? (
            <p id={`${id}-err`} className="news__error">
              Enter an email address in the form name@example.com.
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
