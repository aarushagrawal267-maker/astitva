"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/system/page-header";
import { Section } from "@/components/system/section";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { ShopHeader } from "@/components/layout/shop-shell";
import { errorCopy } from "@/messages/en/shell";
import "@/components/layout/shell.css";

/**
 * The root error boundary (§4.12) in the same PageHeader pattern as every page: apology for our own
 * fault, retry, ways forward, and a reference matching the server log.
 */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  const [pending, setPending] = useState(false);
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <>
      <ShopHeader variant="system" />
      <main id="main" tabIndex={-1}>
        <PageHeader
          label={errorCopy.kicker}
          title={errorCopy.heading}
          standfirst={errorCopy.body}
          actions={
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <Button
                variant="primary"
                pending={pending}
                pendingLabel={errorCopy.retrying}
                onClick={() => {
                  setPending(true);
                  retry();
                }}
              >
                {errorCopy.retry}
              </Button>
              <TextLink href={errorCopy.contact.href}>{errorCopy.contact.label}</TextLink>
              <TextLink href={errorCopy.home.href}>{errorCopy.home.label}</TextLink>
            </div>
          }
        />
        <Section>
          <p className="type-small text-teak">
            {digest ? (
              <>
                {errorCopy.referenceLabel}: <code className="tabular-nums">{digest}</code>
              </>
            ) : (
              errorCopy.noReference
            )}
          </p>
        </Section>
      </main>
    </>
  );
}
