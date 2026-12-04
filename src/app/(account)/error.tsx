"use client";

import { PageHeader } from "@/components/system/page-header";
import { Section } from "@/components/system/section";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";

/**
 * (account) error boundary (§3.1 errors, §6.10): say it is the house's fault, offer a retry and a
 * support reference. Nothing the visitor typed is lost by a retry of the page. Same PageHeader pattern
 * as every other page.
 */
export default function AccountError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <>
      <PageHeader
        label="Something went wrong"
        title="This page did not load"
        standfirst="The fault is ours. Try again; if it happens again, write to the house and quote the reference below."
        actions={
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <Button variant="primary" onClick={() => retry()}>
              Try again
            </Button>
            <TextLink href="/contact">Write to the house</TextLink>
          </div>
        }
      />
      {error.digest ? (
        <Section>
          <p className="type-small text-text-muted">
            Reference <span className="type-numerals" translate="no">{error.digest}</span>
          </p>
        </Section>
      ) : null}
    </>
  );
}
