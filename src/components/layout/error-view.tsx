"use client";

/** The 500 body (§4.12): apology for our own fault, retry, and a reference matching the server log. */
import { useEffect, useState } from "react";
import { errorCopy } from "@/messages/en/shell";
import { StatusPage } from "./status-page";

export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  const [pending, setPending] = useState(false);
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatusPage
      kicker={errorCopy.kicker}
      heading={errorCopy.heading}
      body={<p>{errorCopy.body}</p>}
      links={[errorCopy.contact, errorCopy.home]}
    >
      <button
        type="button"
        className="btn btn-primary"
        aria-busy={pending || undefined}
        onClick={() => {
          setPending(true);
          retry();
        }}
      >
        {pending ? errorCopy.retrying : errorCopy.retry}
      </button>
      <p className="type-small mt-8 text-teak">
        {digest ? (
          <>
            {errorCopy.referenceLabel}: <code className="status-page__reference">{digest}</code>
          </>
        ) : (
          errorCopy.noReference
        )}
      </p>
    </StatusPage>
  );
}
