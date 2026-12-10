"use client";

import { useId, useMemo, useRef, useState, type FormEvent, type SyntheticEvent } from "react";
import { z } from "zod";
import { Button, Checkbox, Field, Input, Select, Textarea } from "@/components/ui";
import {
  FallbackFields,
  HOUSE_EMAIL_FALLBACK,
  SENDING_LABEL,
  fallbackFormProps,
  readHoneypot,
  replySentence,
  useHydrated,
  useReturnedFromFallback,
} from "@/lib/forms/house-form";
import { isForbiddenKey, submitToHouse, type HouseFormName } from "@/lib/forms/submit";

export type EnquiryKind = "BESPOKE" | "GIFTING" | "TRADE" | "ARTISAN_PARTNERSHIP";

export type EnquiryField =
  | { name: string; label: string; kind: "text" | "email" | "tel" | "date" | "number"; required?: boolean; hint?: string; autoComplete?: string }
  | { name: string; label: string; kind: "textarea"; required?: boolean; hint?: string; minLength?: number }
  | { name: string; label: string; kind: "select"; options: readonly string[]; required?: boolean; hint?: string }
  | { name: string; label: string; kind: "file"; hint?: string };

const PREFIX: Record<EnquiryKind, string> = { BESPOKE: "BSP", GIFTING: "GFT", TRADE: "TRD", ARTISAN_PARTNERSHIP: "PTN" };
const FORM_NAME: Record<EnquiryKind, HouseFormName> = { BESPOKE: "bespoke", GIFTING: "gifting", TRADE: "trade", ARTISAN_PARTNERSHIP: "partners" };
const SUBJECT: Record<EnquiryKind, string> = {
  BESPOKE: "Bespoke enquiry",
  GIFTING: "Gifting request",
  TRADE: "Trade application",
  ARTISAN_PARTNERSHIP: "Artisan partnership interest",
};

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
 * Enquiry form (§3.15). Validates on the client, then emails the house through submitToHouse
 * (src/lib/forms/submit.ts). Without JavaScript the same form posts straight to FormSubmit.
 * Photographs travel only with the no-JS post; with JavaScript their file names are listed and the
 * house asks for the files by email.
 */
export function EnquiryForm({ kind, fields, submitLabel, responseTime }: { kind: EnquiryKind; fields: readonly EnquiryField[]; submitLabel: string; responseTime: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ ref: string; name: string; files: number } | null>(null);
  const [pending, setPending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  // Errors are first read out by the summary, which takes focus on submit. Only after that first
  // submit do the per-field regions become live, and each answer is rechecked as it is corrected.
  const [submitted, setSubmitted] = useState(false);
  const schema = useMemo(() => buildSchema(fields), [fields]);
  const [returned, dismissReturned] = useReturnedFromFallback(FORM_NAME[kind]);
  const hydrated = useHydrated();
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  /** After the first submit: recheck one answer on blur, and clear its error as soon as it is fixed. */
  function recheck(e: SyntheticEvent<HTMLFormElement>, on: "blur" | "change") {
    if (!submitted) return;
    const el = e.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return;
    const rule = schema.shape[el.name];
    if (!rule) return;
    const box = el instanceof HTMLInputElement && el.type === "checkbox";
    const parsed = rule.safeParse(box ? (el.checked ? "on" : undefined) : el.value);
    const message = parsed.success ? undefined : parsed.error.issues[0]?.message;
    // While typing, only clear an error; a new one waits for the visitor to leave the field.
    if (on === "change" && message && !box) return;
    setErrors((prev) => {
      if (prev[el.name] === message) return prev;
      if (message) return { ...prev, [el.name]: message };
      return Object.fromEntries(Object.entries(prev).filter(([key]) => key !== el.name));
    });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const formData = new FormData(e.currentTarget);
    const values: Record<string, string> = {};
    const fileNames: Record<string, string[]> = {};
    for (const [k, v] of formData.entries()) {
      if (k.startsWith("_") || k === "form") continue;
      if (typeof v === "string") values[k] = v;
      else if (v.name) (fileNames[k] ??= []).push(v.name);
    }
    setSubmitted(true);
    const result = schema.safeParse(values);
    if (!result.success) {
      const next: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);
        next[key] ??= issue.message;
      }
      setErrors(next);
      setSendError(null);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    setSendError(null);
    setPending(true);
    const ref = `${PREFIX[kind]}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const name = values["name"]?.trim() ?? "";
    const emailField = fields.find((f) => f.kind === "email");
    const email = emailField ? (values[emailField.name]?.trim() ?? "") : "";
    // Fields in the order the visitor saw them, with their labels as keys so the email reads plainly.
    const sentFields: Record<string, string> = { reference: ref };
    for (const f of fields) {
      if (isForbiddenKey(f.name)) continue;
      if (f.kind === "file") {
        const names = fileNames[f.name];
        if (names?.length) sentFields[f.label] = `${names.join(", ")} (files not attached; ask the visitor to email them)`;
        continue;
      }
      sentFields[f.label] = values[f.name] ?? "";
    }
    sentFields["Consent to contact"] = "Yes";
    const files = Object.values(fileNames).reduce((n, list) => n + list.length, 0);
    const sent = await submitToHouse({
      form: FORM_NAME[kind],
      subject: `${SUBJECT[kind]} — ${name || email || "website visitor"}`,
      fields: sentFields,
      replyTo: email,
      honeypot: readHoneypot(formData),
    });
    setPending(false);
    if (!sent.ok) {
      setSendError(sent.error);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setSubmitted(false);
    setDone({ ref, name, files });
    requestAnimationFrame(() => doneRef.current?.focus());
  }

  if (done || returned) {
    const first = done?.name.split(" ")[0];
    return (
      <div ref={doneRef} tabIndex={-1} role="status" aria-labelledby={headingId} className="border border-line-strong bg-surface-raised p-8 md:p-12 outline-none">
        <p className="type-label m-0 text-text-muted">Enquiry sent</p>
        <h3 id={headingId} className="mt-6 font-serif text-h3 text-text">{first ? `Thank you, ${first} — your message has reached the house.` : "Thank you — your message has reached the house."}</h3>
        <dl className="mt-6 grid gap-4 border-y border-line py-6 sm:grid-cols-2">
          {done ? <div><dt className="text-label text-text-muted">Reference</dt><dd className="mt-1 font-mono text-h4 text-text" data-testid="enquiry-reference">{done.ref}</dd></div> : null}
          <div><dt className="text-label text-text-muted">Expected reply</dt><dd className="mt-1 text-body text-text">{responseTime}</dd></div>
        </dl>
        <p className="mt-6 max-w-[56ch] text-body text-text">
          {replySentence(responseTime)} A person from the house writes back to the address you gave.
          {done && done.files > 0 ? " We will ask you to send your photographs by email when we reply." : ""}
        </p>
        <Button className="mt-8" variant="secondary" onClick={() => { setDone(null); dismissReturned(); }}>Write another enquiry</Button>
      </div>
    );
  }

  // Summary links follow the order of the fields, not the order in which errors were added.
  const errorList = [...fields.map((f) => f.name), "consent"].filter((k) => errors[k]).map((k) => [k, errors[k]] as const);
  return (
    <form
      {...fallbackFormProps}
      encType="multipart/form-data"
      noValidate={hydrated}
      onSubmit={(e) => void onSubmit(e)}
      onBlur={(e) => recheck(e, "blur")}
      onChange={(e) => recheck(e, "change")}
      aria-label={submitLabel}
      className="grid gap-6"
    >
      <FallbackFields form={FORM_NAME[kind]} subject={`${SUBJECT[kind]} — website`} anchor="enquire" />
      {/* Not a live region: focus moves here on submit, which reads it once. */}
      <div ref={summaryRef} tabIndex={-1} className="outline-none">
        {errorList.length > 0 ? (
          <div className="border-l-2 border-error-text bg-surface-raised p-4">
            <p className="text-body font-semibold text-error-text">Check {errorList.length === 1 ? "one answer" : `${errorList.length} answers`} below.</p>
            <ul className="mt-2 list-disc pl-5 text-small">
              {errorList.map(([k, m]) => <li key={k}><a className="underline" href={`#enq-${k}`}>{m}</a></li>)}
            </ul>
          </div>
        ) : sendError ? (
          <div className="border-l-2 border-error-text bg-surface-raised p-4" data-testid="enquiry-send-error">
            <p className="text-body font-semibold text-error-text">Your enquiry was not sent.</p>
            <p className="mt-2 text-small">{sendError}</p>
          </div>
        ) : null}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {fields.map((f) => {
          const id = `enq-${f.name}`;
          const required = "required" in f && !!f.required;
          const wide = f.kind === "textarea" || f.kind === "file";
          return (
            <Field key={f.name} id={id} label={f.label} {...(f.hint ? { hint: f.hint } : {})} {...(wide ? { className: "md:col-span-2" } : {})} error={errors[f.name]} required={required} optional={!required} live={submitted}>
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
      <div>
        {/* The summary links to #enq-consent: the checkbox itself, which its error describes. */}
        <Checkbox
          id="enq-consent"
          name="consent"
          label="You may contact me about this enquiry. Nothing else is sent."
          invalid={!!errors.consent}
          required
          aria-describedby={errors.consent ? "enq-consent-error" : undefined}
        />
        <div {...(submitted ? { "aria-live": "polite" as const, "aria-atomic": true } : {})}>
          {errors.consent ? (
            <p id="enq-consent-error" className="field-error mt-2">
              {errors.consent}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" pending={pending} pendingLabel={SENDING_LABEL} disabled={pending}>{submitLabel}</Button>
        <p className="text-small text-text-muted">{HOUSE_EMAIL_FALLBACK}</p>
      </div>
    </form>
  );
}
