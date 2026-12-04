import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cn } from "@/lib/cn";

type ProseProps<T extends ElementType> = {
  as?: T;
  /** editorial: Body L serif for long reads and story introductions; plain: Body sans for UI copy and legal text. */
  tone?: "editorial" | "plain";
} & Omit<ComponentPropsWithoutRef<T>, "as">;

/**
 * Running text at the house measure (≤ 66ch): pretty wrapping, balanced headings, underlined links,
 * quiet rules. Rich text from the CMS renders through an allow-list into this container.
 */
export function Prose<T extends ElementType = "div">({ as, tone = "editorial", className, ...rest }: ProseProps<T>) {
  const Tag: ElementType = as ?? "div";
  return (
    <Tag
      className={cn(
        "measure",
        tone === "editorial" ? "type-body-l" : "type-body",
        // Rhythm between blocks; headings sit closer to what follows than to what precedes.
        "[&>*+*]:mt-[1em] [&>h2]:mt-[2em] [&>h3]:mt-[1.75em] [&>h2+*]:mt-[0.75em] [&>h3+*]:mt-[0.5em]",
        "[&>h2]:type-h2 [&>h3]:type-h3 [&>h4]:type-h4",
        "[&_a]:text-link [&_a]:underline [&_a]:decoration-1 [&_a]:underline-offset-[3px] [&_a:hover]:decoration-2",
        "[&>ul]:list-disc [&>ul]:ps-[1.25em] [&>ol]:list-decimal [&>ol]:ps-[1.5em] [&_li+li]:mt-[0.35em] [&_li]:ps-1",
        "[&>blockquote]:border-s [&>blockquote]:border-line [&>blockquote]:ps-6",
        "[&>hr]:my-[2.5em] [&>hr]:border-line",
        "[&_figcaption]:type-caption [&_figcaption]:mt-2",
        className,
      )}
      {...rest}
    />
  );
}
