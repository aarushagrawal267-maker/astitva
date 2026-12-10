"use client";

/**
 * The 500 (§4.12) in the one page pattern: PageHeader with the apology, one primary "Try again" and
 * TextLinks as its action row, then a Section with the reference that matches the server log. Used by
 * the (site) boundary inside the site chrome, and by the root and global boundaries in the reduced shell.
 */
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/system/page-header";
import { Section } from "@/components/system/section";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { errorCopy } from "@/messages/en/shell";

export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  const [pending, setPending] = useState(false);
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <>
      <PageHeader
        label={errorCopy.kicker}
        title={errorCopy.heading}
        standfirst={errorCopy.body}
        actions={
          <>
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
          </>
        }
      />
      <Section aria-label={errorCopy.referenceLabel}>
        <p className="type-small m-0 max-w-[60ch] text-text-muted">
          {digest ? (
            <>
              {errorCopy.referenceLabel}: <code className="status-reference">{digest}</code>
            </>
          ) : (
            errorCopy.noReference
          )}
        </p>
      </Section>
    </>
  );
}
