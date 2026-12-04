import type { Metadata } from "next";
import { SkipLink } from "@/components/ui/skip-link";
import { NotFoundView } from "@/components/layout/not-found-view";
import { ShopFooter, ShopHeader } from "@/components/layout/shop-shell";
import { notFoundCopy } from "@/messages/en/shell";
import "@/components/layout/shell.css";

export const metadata: Metadata = { title: notFoundCopy.metaTitle, robots: { index: false } };

/** Unmatched URLs (outside every group): the 404 with a reduced, script-free shell. */
export default function RootNotFound() {
  return (
    <>
      <SkipLink />
      <ShopHeader variant="system" />
      <main id="main" tabIndex={-1}>
        <NotFoundView />
      </main>
      <ShopFooter />
    </>
  );
}
