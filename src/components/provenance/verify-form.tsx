"use client";
/** Verify entry (§5B.12): real GET form that works without JS; this island adds masking and inline check feedback. */
import { useState, type ChangeEvent, type FormEvent } from "react";
import { classifyCode, formatCode, isSerialOrOrderInput, normaliseCode, HELP } from "./code";
import { Button } from "@/components/ui/button";
import { withBasePath } from "@/lib/asset";

export function VerifyForm({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const [composing, setComposing] = useState(false);
  const [shown, setShown] = useState<string | null>(null);

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    const el = e.target;
    const atEnd = el.selectionStart === el.value.length;
    // A serial or order number is kept as typed, so the submit check can name it (not mask it into a code).
    const mask = !composing && atEnd && !isSerialOrOrderInput(el.value);
    const next = mask ? formatCode(normaliseCode(el.value).slice(0, 13)) : el.value;
    setValue(next);
    if (shown) setShown(null);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    const shape = classifyCode(value);
    if (shape === "valid") return;
    e.preventDefault();
    setShown(shape === "serial" || shape === "order" ? HELP[shape] : shape === "empty" ? "Enter the 13-character code on the certificate card." : HELP.mistyped);
  }

  const errId = "verify-code-error";
  return (
    <form action={withBasePath("/verify")} method="get" onSubmit={onSubmit} noValidate className="verify-form" data-testid="verify-form">
      <label htmlFor="verify-code" className="field-label verify-label">Certificate code</label>
      <p id="verify-code-hint" className="field-hint verify-hint">13 characters, as printed on the certificate card: XXXX-XXXX-XXXX-X. Or scan the QR on the card with your phone&rsquo;s camera.</p>
      <input
        id="verify-code" name="code" value={value} onChange={onChange}
        onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
        inputMode="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20}
        aria-describedby={shown ? `verify-code-hint ${errId}` : "verify-code-hint"} aria-invalid={shown ? true : undefined}
        className="input verify-input" placeholder="XXXX-XXXX-XXXX-X"
      />
      <p id={errId} className="verify-error" role="alert">{shown}</p>
      <Button type="submit" variant="primary">Verify</Button>
    </form>
  );
}
