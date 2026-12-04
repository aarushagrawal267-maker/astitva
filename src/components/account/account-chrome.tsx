import type { ReactNode } from "react";
import { Link } from "@/components/ui/link";

/**
 * The (account) group's quiet frame (§6.1): a 56 px masthead carrying only the wordmark, and a one-line
 * footer. Daylight, no promotional chrome, no motion. The wordmark is the standing signature (§5B.17);
 * until the drawn wordmark ships from the layout shell it is set in the house serif.
 */
export function AccountMasthead({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b border-line">
      <div className="container-content flex min-h-14 items-center justify-between gap-6">
        <Link
          href="/"
          variant="plain"
          aria-label="Astitva, home"
          className="inline-flex min-h-11 items-center font-serif text-[1.375rem] leading-none text-ink no-underline"
          translate="no"
        >
          <span aria-hidden="true">Astitva</span>
        </Link>
        {children ? <div className="flex items-center gap-6">{children}</div> : null}
      </div>
    </header>
  );
}

export function AccountFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="container-content flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6 type-small text-text-muted">
        <p>Questions about an account or an order? The house answers every message.</p>
        <ul className="flex flex-wrap gap-x-6">
          <li>
            <Link href="/contact" variant="standalone">
              Write to the house
            </Link>
          </li>
          <li>
            <Link href="/legal/privacy" variant="standalone">
              Privacy notice
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}

/**
 * The composition shared by the sign-in pages (§5.8, §5B.11): the title and one sentence on the left,
 * the form on the right on a hairline; on mobile a single column in reading order (title, form, then
 * the secondary links). No card, no box, generous air.
 */
export function AuthFrame({
  title,
  lede,
  children,
  aside,
}: {
  title: string;
  lede: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="container-content py-12 lg:py-24">
      <div className="grid gap-y-10 lg:grid-cols-12 lg:gap-x-gutter">
        <header className="lg:col-span-5 lg:row-start-1">
          <h1 className="type-h1 text-ink">{title}</h1>
          <div className="mt-6 max-w-[38ch] type-body-l text-text-muted">{lede}</div>
        </header>
        <div className="border-t border-line pt-8 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:border-t-0 lg:border-l lg:pt-0 lg:ps-12">
          <div className="max-w-[28rem]">{children}</div>
        </div>
        {aside ? <div className="type-body lg:col-span-5 lg:row-start-2 lg:self-end">{aside}</div> : null}
      </div>
    </div>
  );
}

/** A short list of secondary routes under the title ("New to the house?" and so on). */
export function AuthAside({ items }: { items: { lead: string; href: string; label: string }[] }) {
  return (
    <ul className="grid gap-4 border-t border-line pt-6">
      {items.map((item) => (
        <li key={item.href} className="grid gap-0.5">
          <span className="type-small text-text-muted">{item.lead}</span>
          <span>
            <Link href={item.href} variant="standalone">
              {item.label}
            </Link>
          </span>
        </li>
      ))}
    </ul>
  );
}
