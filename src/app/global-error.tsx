"use client";

/** Replaces the root layout when it fails: its own document, the house fonts and styles (§4.12). */
import { ErrorView } from "@/components/layout/error-view";
import { ShopFooter, ShopHeader } from "@/components/layout/shop-shell";
import { SkipLink } from "@/components/ui/skip-link";
import { errorCopy } from "@/messages/en/shell";
import { fontVariables } from "./fonts";
import "./globals.css";
import "@/components/layout/shell.css";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <title>{`${errorCopy.metaTitle} · ASTITVA`}</title>
        <SkipLink />
        <ShopHeader variant="system" />
        <main id="main" tabIndex={-1}>
          <ErrorView error={error} retry={retry} />
        </main>
        <ShopFooter />
      </body>
    </html>
  );
}
