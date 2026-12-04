"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button, Checkbox, Field, Input, Select, Textarea } from "@/components/ui";

export type EnquiryKind = "BESPOKE" | "GIFTING" | "TRADE" | "ARTISAN_PARTNERSHIP";

export type EnquiryField =
  | { name: string; label: string; kind: "text" | "email" | "tel" | "date" | "number"; required?: boolean; hint?: string; autoComplete?: string }
  | { name: string; label: string; kind: "textarea"; required?: boolean; hint?: string; minLength?: number }
  | { name: string; label: string; kind: "select"; options: readonly string[]; required?: boolean; hint?: string }
  | { name: string; label: string; kind: "file"; hint?: string };

const PREFIX: Record<EnquiryKind, string> = { BESPOKE: "BSP", GIFTING: "GFT", TRADE: "TRD", ARTISAN_PARTNERSHIP: "PTN" };

function buildSchema(fields: readonly EnquiryField[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of fields) {
    if (f.kind === "file") continue;
    const required = "required" in f && f.required;
    let s: z.ZodType<string, string>;
    if (f.kind === "email") s = z.string().trim().email("Enter an email address in the form name@example.com.");
    else if (f.kind === "tel") s = z.string().trim().regex(/^[+\d][\d\s-]{6,}$/, "Enter a phone number with country code, for example +91 98200 00000.");
    else if (f.kind === "date")
      s = z.string().refine((v) => !v || new Date(v).getTime() > Date.now(), "Choose a date after today.");
    else if (f.kind === "textarea" && f.minLength)
      s = z.string().trim().min(f.minLength, `Write at least ${f.minLength} characters so we can reply properly.`);
    else s = z.string().trim();
    shape[f.name] = required
      ? z.string().trim().min(1, `Enter ${f.label.toLowerCase()}.`).pipe(s)
      : z.union([z.literal(""), s]);
  }
  shape.consent = z.literal("on", { message: "Confirm that we may contact you about this enquiry." });
  return z.object(shape);
}

/**
 * Enquiry form (§3.15). FRONTEND-ONLY preview: validates on the client and shows a success state
 * with a reference; nothing is sent. Turnstile renders as a labelled placeholder.
 */
export function EnquiryForm({ kind, fields, submitLabel, responseTime }: { kind: EnquiryKind; fields: readonly EnquiryField[]; submitLabel: string; responseTime: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ ref: string; name: string } | null>(null);
  const [pending, setPending] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(data)) if (typeof v === "string") values[k] = v;
    const result = buildSchema(fields).safeParse(values);
    if (!result.success) {
      const next: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);
        next[key] ??= issue.message;
      }
      setErrors(next);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    setPending(true);
    window.setTimeout(() => {
      const ref = `${PREFIX[kind]}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      setDone({ ref, name: values.name ?? "" });
      setPending(false);
      requestAnimationFrame(() => doneRef.current?.focus());
    }, 600);
  }

  if (done) {
    return (
      <div ref={doneRef} tabIndex={-1} role="status" aria-labelledby={headingId} className="border border-line-strong bg-surface-raised p-8 md:p-12 outline-none">
        <p className="inline-block border border-marigold px-3 py-1 text-label uppercase tracking-[0.12em] text-teak">Preview — enquiries are not sent yet</p>
        <h3 id={headingId} className="mt-6 font-serif text-h3 text-ink">Thank you{done.name ? `, ${done.name.split(" ")[0]}` : ""}. Your enquiry is written down.</h3>
        <dl className="mt-6 grid gap-4 border-y border-line py-6 sm:grid-cols-2">
          <div><dt className="text-label text-text-muted">Reference</dt><dd className="mt-1 font-mono text-h4 text-ink" data-testid="enquiry-reference">{done.ref}</dd></div>
          <div><dt className="text-label text-text-muted">Expected reply</dt><dd className="mt-1 text-body text-ink">{responseTime}</dd></div>
        </dl>
        <p className="mt-6 max-w-[56ch] text-body text-text">
          When enquiries go live, a copy is emailed to you and a person from the house replies. In this preview nothing has left your browser, so please write to us directly if your need is urgent.
        </p>
        <Button className="mt-8" variant="secondary" onClick={() => setDone(null)}>Write another enquiry</Button>
      </div>
    );
  }

  const errorList = Object.entries(errors);
  return (
    <form noValidate onSubmit={onSubmit} aria-label={submitLabel} className="grid gap-6">
      <div ref={summaryRef} tabIndex={-1} className="outline-none" aria-live="assertive">
        {errorList.length > 0 ? (
          <div className="border-l-2 border-error bg-surface-raised p-4">
            <p className="text-body font-semibold text-error">Check {errorList.length === 1 ? "one answer" : `${errorList.length} answers`} below.</p>
            <ul className="mt-2 list-disc pl-5 text-small">
              {errorList.map(([k, m]) => <li key={k}><a className="underline" href={`#enq-${k}`}>{m}</a></li>)}
            </ul>
          </div>
        ) : null}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {fields.map((f) => {
          const id = `enq-${f.name}`;
          const required = "required" in f && !!f.required;
          const wide = f.kind === "textarea" || f.kind === "file";
          return (
            <Field key={f.name} id={id} label={f.label} {...(f.hint ? { hint: f.hint } : {})} {...(wide ? { className: "md:col-span-2" } : {})} error={errors[f.name]} required={required} optional={!required}>
              {f.kind === "textarea" ? (
                <Textarea name={f.name} rows={5} required={required} />
              ) : f.kind === "select" ? (
                <Select name={f.name} required={required} defaultValue="">
                  <option value="">Choose one</option>
                  {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </Select>
              ) : f.kind === "file" ? (
                <Input type="file" name={f.name} accept="image/jpeg,image/png,image/webp" multiple />
              ) : (
                <Input type={f.kind} name={f.name} required={required} autoComplete={f.autoComplete} />
              )}
            </Field>
          );
        })}
      </div>
      <div id="enq-consent">
        <Checkbox name="consent" label="You may contact me about this enquiry. Nothing else is sent." invalid={!!errors.consent} />
        {errors.consent ? <p className="field-error mt-2" role="alert">{errors.consent}</p> : null}
      </div>
      <div className="flex items-center gap-3 border border-dashed border-line-strong p-4 text-small text-text-muted" aria-label="Verification">
        <span aria-hidden="true" className="inline-block size-4 border border-line-strong" />
        A short human check (Cloudflare Turnstile) runs here once enquiries go live.
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="tall" pending={pending} pendingLabel="Writing it down">{submitLabel}</Button>
        <p className="text-small text-text-muted">Preview — enquiries are not sent yet.</p>
      </div>
    </form>
  );
}
