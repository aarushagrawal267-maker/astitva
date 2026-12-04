import type { ReactNode } from "react";
import { DemoBadge } from "@/components/ui/demo-badge";

/** Every account page in the preview: says plainly that this is a demonstration account. */
export function PreviewBand() {
  return (
    <p role="note" className="demo-strip" data-testid="account-preview-band">
      Preview: a demonstration account. Nothing here is a real order, and changes stay in this browser.
    </p>
  );
}

export function AccountPageHeader({ title, lede, demo = true }: { title: ReactNode; lede?: ReactNode; demo?: boolean }) {
  return (
    <header className="grid gap-4">
      <h1 className="type-h1 text-ink">
        {title} {demo ? <DemoBadge className="align-middle" /> : null}
      </h1>
      {lede ? <p className="max-w-[56ch] type-body-l text-text-muted">{lede}</p> : null}
    </header>
  );
}
