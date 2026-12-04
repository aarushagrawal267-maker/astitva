"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { verifyHref } from "@/components/provenance";
import { withBasePath } from "@/lib/asset";

/**
 * Inline verify field (§3.2 chapters 3 and 9). Submits to /verify/[code]; works without JavaScript
 * through the GET fallback to /verify?code=.
 */
export function VerifyField({ label = "Certificate code", tone = "light" }: { label?: string; tone?: "light" | "paper" }) {
  const router = useRouter();
  const id = useId();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = new FormData(e.currentTarget).get("code");
    const code = typeof raw === "string" ? raw.trim().toUpperCase().replace(/\s+/g, "") : "";
    if (code.length < 4) {
      setError("Enter the code printed on your certificate, for example ABCD-EFGH-JKMN-P.");
      return;
    }
    setError(null);
    router.push(verifyHref(code));
  }

  return (
    <form action={withBasePath("/verify")} method="get" className="home-verify" data-tone={tone} onSubmit={onSubmit} noValidate>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="home-verify-row">
        <input
          id={id}
          name="code"
          className="input type-numerals"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="XXXX-XXXX-XXXX-X"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
        />
        <button type="submit" className="btn btn-secondary">
          Verify
        </button>
      </div>
      {error ? (
        <p id={`${id}-err`} className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
