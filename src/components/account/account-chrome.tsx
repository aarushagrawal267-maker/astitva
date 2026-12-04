import type { ReactNode } from "react";
import { PageHeader, Section, TextLink } from "@/components/system";

/**
 * The composition shared by the sign-in pages (§5.8, §5B.11; RESTRUCTURE_PLAN §3): the PageHeader
 * (title and one sentence), then one Section with the form on the right on a hairline and the
 * secondary links on the left. On mobile a single column in reading order: form, then the links.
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
    <>
      <PageHeader title={title} standfirst={lede} />
      <Section>
        <div className="grid gap-y-12 lg:grid-cols-12 lg:gap-x-gutter">
          <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:border-l lg:border-line lg:ps-12">
            <div className="max-w-[28rem]">{children}</div>
          </div>
          {aside ? <div className="type-body lg:col-span-5 lg:row-start-1 lg:self-start">{aside}</div> : null}
        </div>
      </Section>
    </>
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
            <TextLink href={item.href}>{item.label}</TextLink>
          </span>
        </li>
      ))}
    </ul>
  );
}
