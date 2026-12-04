"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const EMAIL_KEY = "astitva.preview.email-preferences";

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

export function EmailPreferencesForm() {
  const [saved, setSaved] = useState("");
  const [initial] = useState(() => (typeof window === "undefined" ? {} : readPrefs()));
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const prefs = Object.fromEntries(LETTERS.map((l) => [l.id, data.get(l.id) === "on"]));
    try {
      window.localStorage.setItem(EMAIL_KEY, JSON.stringify(prefs));
    } catch {
      /* ignore */
    }
    setSaved("Preferences saved in this browser. Order and receipt emails are always sent.");
  }
  return (
    <form onSubmit={onSubmit} className="grid max-w-[40rem] gap-6" data-testid="email-preferences">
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
      <Button type="submit" className="justify-self-start">
        Save preferences
      </Button>
      <p role="status" className="type-small text-success">
        {saved}
      </p>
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
