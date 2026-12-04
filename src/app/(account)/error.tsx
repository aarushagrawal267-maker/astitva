"use client";

import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/system/text-link";

/**
 * (account) error boundary (§3.1 errors, §6.10): say it is the house's fault, offer a retry and a
 * support reference. Nothing the visitor typed is lost by a retry of the page.
 */
export default function AccountError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-content py-16 lg:py-24">
      <div className="max-w-[40rem]">
        <h1 className="type-h1 text-ink">This page did not load</h1>
        <p className="mt-6 type-body-l">The fault is ours. Try again; if it happens again, write to the house and quote the reference below.</p>
        {error.digest ? (
          <p className="mt-4 type-small text-text-muted">
            Reference <span className="type-numerals" translate="no">{error.digest}</span>
          </p>
        ) : null}
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
          <Button onClick={() => reset()}>Try again</Button>
          <TextLink href="/contact">
            Write to the house
          </TextLink>
        </div>
      </div>
    </div>
  );
}
