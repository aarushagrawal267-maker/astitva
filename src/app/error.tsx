"use client";

/**
 * The root error boundary (§4.12): the reduced shell (the site chrome itself may be what failed) around
 * the same PageHeader pattern as every page, via ErrorView.
 */
import { ErrorView } from "@/components/layout/error-view";
import { ShopFooter, ShopHeader } from "@/components/layout/shop-shell";
import { SkipLink } from "@/components/ui/skip-link";
import "@/components/layout/shell.css";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <SkipLink />
      <ShopHeader variant="system" />
      <main id="main" tabIndex={-1}>
        <ErrorView error={error} retry={retry} />
      </main>
      <ShopFooter />
    </>
  );
}
