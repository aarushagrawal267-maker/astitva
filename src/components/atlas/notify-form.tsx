"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FallbackFields, SENDING_LABEL, THANK_YOU, fallbackFormProps, readHoneypot, useHydrated, useReturnedFromFallback } from "@/lib/forms/house-form";
import { submitToHouse } from "@/lib/forms/submit";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type State = { status: "idle" | "invalid" | "sending" | "done" } | { status: "failed"; error: string };

/**
 * Register interest in a craft that has not arrived yet. Emails the house through submitToHouse
 * (src/lib/forms/submit.ts); without JavaScript the form posts straight to FormSubmit.
 */
export function NotifyForm({ craftName }: { craftName: string }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [returned] = useReturnedFromFallback("craft-interest");
  const hydrated = useHydrated();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state.status === "sending") return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    if (!EMAIL_PATTERN.test(email)) {
      setState({ status: "invalid" });
      return;
    }
    setState({ status: "sending" });
    const sent = await submitToHouse({
      form: "craft-interest",
      subject: `Craft interest — ${craftName}`,
      fields: { craft: craftName, email },
      replyTo: email,
      honeypot: readHoneypot(data),
    });
    setState(sent.ok ? { status: "done" } : { status: "failed", error: sent.error });
  }

  if (state.status === "done" || returned)
    return (
      <p role="status" id="notify">
        {THANK_YOU} We will write once, when {craftName} arrives.
      </p>
    );
  const sending = state.status === "sending";
  return (
    <form id="notify" {...fallbackFormProps} onSubmit={(e) => void onSubmit(e)} noValidate={hydrated} className="flex max-w-md flex-col gap-2">
      <FallbackFields form="craft-interest" subject={`Craft interest — ${craftName}`} anchor="notify" />
      <input type="hidden" name="craft" value={craftName} />
      <label htmlFor="notify-email">Tell me when {craftName} arrives</label>
      <input id="notify-email" name="email" type="email" required autoComplete="email" className="input min-h-11 border border-[var(--stone-strong)] px-3"
        aria-invalid={state.status === "invalid" || undefined} aria-describedby={state.status === "invalid" || state.status === "failed" ? "notify-err" : undefined} />
      {state.status === "invalid" && <p id="notify-err" className="text-[var(--error)] text-sm">Enter an email address, like name@example.com.</p>}
      {state.status === "failed" && <p id="notify-err" role="alert" className="text-[var(--error)] text-sm">{state.error}</p>}
      <Button type="submit" variant="secondary" className="self-start" pending={sending} pendingLabel={SENDING_LABEL} disabled={sending}>Register interest</Button>
    </form>
  );
}
