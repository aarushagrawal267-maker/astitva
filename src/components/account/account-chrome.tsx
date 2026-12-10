import type { ReactNode } from "react";
import { PageHeader, Section, TextLink } from "@/components/system";
import { REPLY_WINDOW } from "@/messages/en/shell";

/**
 * The composition shared by the sign-in pages (§5.8, §5B.11; RESTRUCTURE_PLAN §3): the PageHeader
 * (label, title and one sentence), then one Section with two ruled columns: the form in columns 1–5
 * and the aside (what an account is for, the other ways in, help) in columns 8–12. On mobile a single
 * column in reading order: form, then the aside. Every page has an aside, so no column stands empty.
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
  aside: ReactNode;
}) {
  return (
    <>
      <PageHeader label="Your account" title={title} standfirst={lede} />
      <Section>
        <div className="grid gap-y-14 lg:grid-cols-12 lg:gap-x-gutter">
          <div className="border-t border-line-strong pt-8 lg:col-span-5">
            <div className="max-w-[28rem]">{children}</div>
          </div>
          <div className="lg:col-span-4 lg:col-start-8">{aside}</div>
        </div>
      </Section>
    </>
  );
}

export interface AuthAsideBlock {
  title: string;
  text?: ReactNode;
  /** A short list of what the reader gains, set as quiet ruled lines. */
  points?: string[];
  link?: { href: string; label: string };
}

/** The aside: ruled blocks, each a small heading, a sentence, an optional list and one TextLink. */
export function AuthAside({ blocks }: { blocks: AuthAsideBlock[] }) {
  return (
    <div className="grid gap-10">
      {blocks.map((block) => (
        <section key={block.title} className="grid justify-items-start gap-3 border-t border-line pt-8">
          <h2 className="type-h4 text-text">{block.title}</h2>
          {block.text ? <p className="max-w-[44ch] type-body text-text-muted">{block.text}</p> : null}
          {block.points?.length ? (
            <ul className="mt-1 grid w-full max-w-[44ch]">
              {block.points.map((point) => (
                <li
                  key={point}
                  className="flex gap-3 border-b border-line py-2.5 type-small text-text first:border-t"
                >
                  <span aria-hidden="true" className="text-link">
                    ·
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          ) : null}
          {block.link ? (
            <TextLink href={block.link.href} className="mt-2">
              {block.link.label}
            </TextLink>
          ) : null}
        </section>
      ))}
    </div>
  );
}

/** The help block every token page ends with. */
export const HELP_BLOCK: AuthAsideBlock = {
  title: "Need a hand?",
  text: `Client care replies within ${REPLY_WINDOW.clientCare} and can help with any account or order.`,
  link: { href: "/contact", label: "Write to the house" },
};
