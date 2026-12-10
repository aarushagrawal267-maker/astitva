"use client";

/**
 * One Collaborations form (founder changes 10 Dec, §7). Validates in the browser, then emails the house
 * through submitToHouse (src/lib/forms/submit.ts, form "collaboration") with the field labels as keys.
 * Sending…, thank-you and failure states match the other house forms. Without JavaScript the same form
 * posts straight to FormSubmit.
 */
import { useId, useRef, useState, type FormEvent, type SyntheticEvent } from "react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { Link } from "@/components/ui/link";
import {
  FallbackFields,
  HOUSE_EMAIL_FALLBACK,
  SENDING_LABEL,
  THANK_YOU,
  fallbackFormProps,
  readHoneypot,
  replySentence,
  useHydrated,
  useReturnedFromFallback,
} from "@/lib/forms/house-form";
import { submitToHouse } from "@/lib/forms/submit";
import { validateCollaboration, type CollaborationTab, type RichLine } from "./collaboration-fields";

const FORM = "collaboration" as const;

/** A line of copy with links in it: internal paths go through next/link, the rest are plain anchors. */
function Rich({ line }: { line: RichLine }) {
  return (
    <>
      {line.map((part, i) =>
        typeof part === "string" ? (
          part
        ) : part.href.startsWith("/") ? (
          <Link key={i} href={part.href}>
            {part.label}
          </Link>
        ) : (
          <a key={i} className="link" href={part.href} {...(part.href.startsWith("https:") ? { rel: "noopener" } : {})}>
            {part.label}
          </a>
        ),
      )}
    </>
  );
}

export function CollaborationForm({ tab }: { tab: CollaborationTab }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [doneName, setDoneName] = useState<string | null>(null);
  // Errors are first read out by the summary, which takes focus on submit. Only after that first
  // submit do the per-field regions become live, and each answer is rechecked as it is corrected.
  const [submitted, setSubmitted] = useState(false);
  const [returned, dismissReturned] = useReturnedFromFallback(FORM);
  const hydrated = useHydrated();
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const headingId = useId();
  const fieldId = (name: string) => `collab-${tab.id}-${name}`;

  /** After the first submit: recheck one answer on blur, and clear its error as soon as it is fixed. */
  function recheck(e: SyntheticEvent<HTMLFormElement>, on: "blur" | "change") {
    if (!submitted) return;
    const el = e.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return;
    const field = tab.fields.find((f) => f.name === el.name);
    if (!field) return;
    const message = validateCollaboration([field], { [field.name]: el.value })[field.name];
    // While typing, only clear an error; a new one waits for the visitor to leave the field.
    if (on === "change" && message) return;
    setErrors((prev) => {
      if (prev[field.name] === message) return prev;
      if (message) return { ...prev, [field.name]: message };
      return Object.fromEntries(Object.entries(prev).filter(([key]) => key !== field.name));
    });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const formData = new FormData(e.currentTarget);
    const values: Record<string, string> = {};
    for (const f of tab.fields) {
      const v = formData.get(f.name);
      values[f.name] = typeof v === "string" ? v : "";
    }
    setSubmitted(true);
    const found = validateCollaboration(tab.fields, values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setSendError(null);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    setSendError(null);
    setPending(true);
    const name = values[tab.nameField]?.trim() ?? "";
    const email = values["email"]?.trim() ?? "";
    // Labels as keys, in the order the visitor saw them, so the email reads plainly.
    const fields: Record<string, string> = { "Enquiry type": tab.label };
    for (const f of tab.fields) fields[f.label] = values[f.name] ?? "";
    const sent = await submitToHouse({
      form: FORM,
      subject: `Collaboration — ${tab.subjectLabel} — ${name || email || "website visitor"}`,
      fields,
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
    setDoneName(name);
    requestAnimationFrame(() => doneRef.current?.focus());
  }

  if (doneName !== null || returned) {
    return (
      <div ref={doneRef} tabIndex={-1} role="status" aria-labelledby={headingId} className="collab-done">
        <p className="collab-done__label">Sent</p>
        <h3 id={headingId} className="collab-done__heading">
          {doneName ? `Thank you, ${doneName} — your message has reached the house.` : THANK_YOU}
        </h3>
        <p className="collab-done__body">
          {replySentence(tab.responseTime)} A person from the house writes back to the details you gave.
        </p>
        {tab.note ? (
          <p className="collab-done__body">
            <Rich line={tab.note} />
          </p>
        ) : null}
        <Button
          variant="secondary"
          className="collab-done__again"
          onClick={() => {
            setDoneName(null);
            dismissReturned();
          }}
        >
          Send another
        </Button>
      </div>
    );
  }

  // Summary links follow the order of the fields, not the order in which errors were added.
  const errorList = tab.fields.filter((f) => errors[f.name]).map((f) => [f.name, errors[f.name]] as const);
  return (
    <form
      {...fallbackFormProps}
      noValidate={hydrated}
      onSubmit={(e) => void onSubmit(e)}
      onBlur={(e) => recheck(e, "blur")}
      onChange={(e) => recheck(e, "change")}
      aria-label={tab.submitLabel}
      className="collab-form"
    >
      <FallbackFields form={FORM} subject={`Collaboration — ${tab.subjectLabel} — website`} anchor="collaborate" />
      <input type="hidden" name="Enquiry type" value={tab.label} />
      {tab.lead ? (
        <p className="collab-form__lead">
          <Rich line={tab.lead} />
        </p>
      ) : null}
      {/* Not a live region: focus moves here on submit, which reads it once. */}
      <div ref={summaryRef} tabIndex={-1} className="collab-form__summary">
        {errorList.length > 0 ? (
          <div className="collab-alert">
            <p className="collab-alert__title">
              Check {errorList.length === 1 ? "one answer" : `${errorList.length} answers`} below.
            </p>
            <ul>
              {errorList.map(([k, m]) => (
                <li key={k}>
                  <a href={`#${fieldId(k)}`}>{m}</a>
                </li>
              ))}
            </ul>
          </div>
        ) : sendError ? (
          <div className="collab-alert" data-testid="collaboration-send-error">
            <p className="collab-alert__title">Your message was not sent.</p>
            <p>{sendError}</p>
          </div>
        ) : null}
      </div>
      <div className="collab-form__grid">
        {tab.fields.map((f) => {
          const id = fieldId(f.name);
          const wide = f.kind === "textarea";
          return (
            <Field
              key={f.name}
              id={id}
              label={f.label}
              {...(f.hint ? { hint: f.hint } : {})}
              {...(wide ? { className: "collab-form__wide" } : {})}
              error={errors[f.name]}
              required={f.required}
              optional={!f.required}
              live={submitted}
            >
              {f.kind === "textarea" ? (
                <Textarea name={f.name} rows={5} required={f.required} />
              ) : f.kind === "select" ? (
                <Select name={f.name} required={f.required} defaultValue="">
                  <option value="">Choose one</option>
                  {f.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  type={f.kind}
                  name={f.name}
                  required={f.required}
                  autoComplete={f.autoComplete}
                  {...(f.kind === "tel" ? { inputMode: "tel" as const } : {})}
                />
              )}
            </Field>
          );
        })}
      </div>
      {tab.note ? (
        <p className="collab-form__note">
          <Rich line={tab.note} />
        </p>
      ) : null}
      <div className="collab-form__actions">
        <Button type="submit" pending={pending} pendingLabel={SENDING_LABEL} disabled={pending}>
          {tab.submitLabel}
        </Button>
        <p className="collab-form__fallback">{HOUSE_EMAIL_FALLBACK}</p>
      </div>
    </form>
  );
}
