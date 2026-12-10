"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  FallbackFields,
  SENDING_LABEL,
  THANK_YOU,
  fallbackFormProps,
  readHoneypot,
  useHydrated,
  useReturnedFromFallback,
} from "@/lib/forms/house-form";
import { submitToHouse } from "@/lib/forms/submit";

const EMAIL_KEY = "astitva.preview.email-preferences";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LETTERS = [
  { id: "journal", label: "Making journal updates", hint: "A note when your maker reaches a new stage. Recommended." },
  { id: "letters", label: "Letters from the house", hint: "A few times a year: new crafts, new makers." },
  { id: "viewing", label: "Private viewings", hint: "Invitations when a piece you saved has a sibling." },
] as const;

function readPrefs(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(EMAIL_KEY) ?? "{}") as Record<string, boolean>;
  } catch {
    return {};
  }
}

type SaveState = { status: "idle" | "sending" | "done" } | { status: "failed"; error: string };

/**
 * Email preferences. Saves the choices in this browser and emails them to the house (with the address
 * they apply to) through submitToHouse, so the house can update its mailing lists by hand.
 */
export function EmailPreferencesForm() {
  const [state, setState] = useState<SaveState>({ status: "idle" });
  const [emailError, setEmailError] = useState<string | undefined>();
  const [initial] = useState(() => (typeof window === "undefined" ? {} : readPrefs()));
  const [returned] = useReturnedFromFallback("email-preferences");
  const hydrated = useHydrated();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.status === "sending") return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    if (!EMAIL_PATTERN.test(email)) {
      setEmailError("Enter the email address these preferences are for, in the form name@example.com.");
      return;
    }
    setEmailError(undefined);
    const prefs = Object.fromEntries(LETTERS.map((l) => [l.id, data.get(l.id) === "on"]));
    try {
      window.localStorage.setItem(EMAIL_KEY, JSON.stringify(prefs));
    } catch {
      /* ignore */
    }
    setState({ status: "sending" });
    const fields: Record<string, string> = { email };
    for (const l of LETTERS) fields[l.label] = prefs[l.id] ? "Yes" : "No";
    const sent = await submitToHouse({
      form: "email-preferences",
      subject: `Email preferences — ${email}`,
      fields,
      replyTo: email,
      honeypot: readHoneypot(data),
    });
    setState(sent.ok ? { status: "done" } : { status: "failed", error: sent.error });
  }

  const sending = state.status === "sending";
  const status =
    state.status === "done" || returned
      ? `${THANK_YOU} Your preferences take effect within two working days. Order and receipt emails are always sent.`
      : "";
  return (
    <form
      {...fallbackFormProps}
      noValidate={hydrated}
      onSubmit={(e) => void onSubmit(e)}
      className="grid max-w-[40rem] gap-6"
      data-testid="email-preferences"
    >
      <FallbackFields form="email-preferences" subject="Email preferences" />
      <Field label="Email" hint="The address these preferences apply to." error={emailError} required>
        <Input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required />
      </Field>
      <fieldset className="grid gap-5">
        <legend className="type-h4 mb-4">What we may write to you about</legend>
        {LETTERS.map((l) => (
          <Checkbox
            key={l.id}
            name={l.id}
            label={l.label}
            hint={l.hint}
            defaultChecked={initial[l.id] ?? l.id === "journal"}
          />
        ))}
      </fieldset>
      <Button type="submit" className="justify-self-start" pending={sending} pendingLabel={SENDING_LABEL} disabled={sending}>
        Save preferences
      </Button>
      <p role="status" className="type-small text-success-text">
        {status}
      </p>
      {state.status === "failed" ? (
        <p role="alert" className="type-small text-error-text">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function PrivacyActions() {
  const [exportStatus, setExportStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>();
  const [deleteStatus, setDeleteStatus] = useState("");

  function onDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = String(new FormData(event.currentTarget).get("confirm") ?? "").trim();
    if (typed !== "DELETE") {
      setDeleteError("Type DELETE in capitals to confirm.");
      return;
    }
    setDeleteError(undefined);
    setConfirming(false);
    setDeleteStatus("In the preview nothing is deleted. On the live site, the house confirms by email within 30 days.");
  }

  return (
    <div className="grid gap-12">
      <section aria-labelledby="export-heading" className="grid gap-4 border-t border-line pt-8">
        <h2 id="export-heading" className="type-h3">
          A copy of your information
        </h2>
        <p className="max-w-[56ch] type-body">
          Everything we hold about you, as a file you can keep: details, addresses, orders, certificates and letters.
        </p>
        <Button
          type="button"
          variant="secondary"
          className="justify-self-start"
          onClick={() => setExportStatus("Preview: no file is prepared. On the live site, a download link arrives by email.")}
        >
          Request a copy
        </Button>
        <p role="status" className="type-small text-text-muted">
          {exportStatus}
        </p>
      </section>
      <section aria-labelledby="delete-heading" className="grid gap-4 border-t border-line pt-8">
        <h2 id="delete-heading" className="type-h3">
          Close your account
        </h2>
        <p className="max-w-[56ch] type-body">
          Your account and its details are erased. Certificates stay valid and verifiable, without your name. Records of
          payment are kept as the law requires.
        </p>
        {confirming ? (
          <form noValidate onSubmit={onDelete} className="grid max-w-[28rem] gap-4">
            <Field label="Type DELETE to confirm" required error={deleteError}>
              <Input name="confirm" autoComplete="off" />
            </Field>
            <div className="flex flex-wrap gap-4">
              <Button type="submit">Close my account</Button>
              <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
                Keep my account
              </Button>
            </div>
          </form>
        ) : (
          <Button type="button" variant="secondary" className="justify-self-start" onClick={() => setConfirming(true)}>
            Close your account
          </Button>
        )}
        <p role="status" className="type-small text-text-muted">
          {deleteStatus}
        </p>
      </section>
    </div>
  );
}
