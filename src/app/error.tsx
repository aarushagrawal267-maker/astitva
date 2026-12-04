"use client";

import { ErrorView } from "@/components/layout/error-view";
import { ShopHeader } from "@/components/layout/shop-shell";
import "@/components/layout/shell.css";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <ShopHeader variant="system" />
      <main id="main" tabIndex={-1}>
        <ErrorView error={error} retry={retry} />
      </main>
    </>
  );
}
