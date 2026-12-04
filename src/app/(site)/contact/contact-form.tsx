"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";

export const CONTACT_TOPICS = [
  "Client care: an order, delivery or certificate",
  "Appointment or private viewing",
  "Bespoke commission",
  "Gifting",
  "Trade and interiors",
  "Press",
  "Something else",
] as const;

const COUNTRIES = [
  "India",
  "Australia",
  "Canada",
  "France",
  "Germany",
  "Japan",
  "Singapore",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Another country",
] as const;

const schema = z.object({
  name: z.string().trim().min(1, "Enter your name."),
  email: z.string().trim().min(1, "Enter your email address.").pipe(z.string().email("Enter an email address in the form name@example.com.")),
  country: z.string().min(1, "Choose your country."),
  topic: z.string().min(1, "Choose what your message is about."),
  message: z.string().trim().min(20, "Write at least 20 characters so we can reply properly."),
});

type FieldName = keyof z.infer<typeof schema>;
const ORDER: FieldName[] = ["name", "email", "country", "topic", "message"];

/**
 * The Contact Us enquiry form. FRONTEND-ONLY preview: validates in the browser and shows a success
 * state with a reference; nothing is sent.
 */
export function ContactForm({ responseTime }: { responseTime: string }) {
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [done, setDone] = useState<{ ref: string; name: string } | null>(null);
  const [pending, setPending] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const values = Object.fromEntries(ORDER.map((k) => [k, String(data.get(k) ?? "")]));
    const result = schema.safeParse(values);
    if (!result.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as FieldName;
        next[key] ??= issue.message;
      }
      setErrors(next);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    setPending(true);
    window.setTimeout(() => {
      setDone({ ref: `CNT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`, name: result.data.name });
      setPending(false);
      requestAnimationFrame(() => doneRef.current?.focus());
    }, 600);
  }

  if (done) {
    const first = done.name.split(" ")[0];
    return (
      <div ref={doneRef} tabIndex={-1} role="status" aria-labelledby={headingId} className="contact-done">
        <p className="type-label m-0 text-teak">Preview — messages are not sent yet</p>
        <h3 id={headingId} className="type-h3 mt-4 mb-0 text-ink">
          Thank you{first ? `, ${first}` : ""}. Your message is written down.
        </h3>
        <dl className="contact-done__facts">
          <div>
            <dt>Reference</dt>
            <dd className="type-numerals" data-testid="contact-reference">
              {done.ref}
            </dd>
          </div>
          <div>
            <dt>Expected reply</dt>
            <dd>{responseTime}</dd>
          </div>
        </dl>
        <p className="type-body m-0 max-w-[56ch] text-text">
          When messages go live, a copy is emailed to you and a person from the house replies. In this preview nothing has left your
          browser.
        </p>
        <Button className="mt-8" variant="secondary" onClick={() => setDone(null)}>
          Write another message
        </Button>
      </div>
    );
  }

  const errorList = ORDER.flatMap((k) => (errors[k] ? [[k, errors[k]] as const] : []));
  return (
    <form noValidate onSubmit={onSubmit} aria-label="Send a message to the house" className="grid gap-6">
      <div ref={summaryRef} tabIndex={-1} className="outline-none" aria-live="assertive">
        {errorList.length > 0 ? (
          <div className="border-l-2 border-error bg-surface-raised p-4">
            <p className="m-0 text-body font-semibold text-error">
              Check {errorList.length === 1 ? "one answer" : `${errorList.length} answers`} below.
            </p>
            <ul className="mt-2 mb-0 list-disc pl-5 text-small">
              {errorList.map(([k, m]) => (
                <li key={k}>
                  <a className="underline" href={`#contact-${k}`}>
                    {m}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Field id="contact-name" label="Name" error={errors.name} required>
          <Input name="name" autoComplete="name" />
        </Field>
        <Field id="contact-email" label="Email" error={errors.email} required>
          <Input name="email" type="email" autoComplete="email" spellCheck={false} />
        </Field>
        <Field id="contact-country" label="Country" error={errors.country} required>
          <Select name="country" autoComplete="country-name" defaultValue="">
            <option value="">Choose one</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="contact-topic" label="Topic" error={errors.topic} required>
          <Select name="topic" defaultValue="">
            <option value="">Choose one</option>
            {CONTACT_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="contact-message" label="Message" error={errors.message} required className="md:col-span-2">
          <Textarea name="message" rows={6} />
        </Field>
      </div>
      <p className="m-0 text-small text-text-muted">We use your details only to reply to this message.</p>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="tall" pending={pending} pendingLabel="Writing it down">
          Send message
        </Button>
        <p className="m-0 text-small text-text-muted">Preview — messages are not sent yet.</p>
      </div>
    </form>
  );
}
