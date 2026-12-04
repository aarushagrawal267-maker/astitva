"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

/** Register interest (preview: not wired to a backend; validates and confirms on the client). */
export function NotifyForm({ craftName }: { craftName: string }) {
  const [state, setState] = useState<"idle" | "error" | "done">("idle");
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setState(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "done" : "error");
  }
  if (state === "done") return <p role="status" id="notify">Noted. We will write once, when {craftName} arrives. (Preview — nothing was sent.)</p>;
  return (
    <form id="notify" onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-2">
      <label htmlFor="notify-email">Tell me when {craftName} arrives</label>
      <input id="notify-email" name="email" type="email" autoComplete="email" className="input min-h-11 border border-[var(--stone-strong)] px-3"
        aria-invalid={state === "error" || undefined} aria-describedby={state === "error" ? "notify-err" : undefined} />
      {state === "error" && <p id="notify-err" className="text-[var(--error)] text-sm">Enter an email address, like name@example.com.</p>}
      <Button type="submit" variant="secondary" className="self-start">Register interest</Button>
    </form>
  );
}
