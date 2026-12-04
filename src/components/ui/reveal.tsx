"use client";

import type { ComponentPropsWithoutRef, ElementType } from "react";
import { useReveal } from "@/lib/motion/reveal";

type RevealProps<T extends ElementType> = { as?: T } & Omit<ComponentPropsWithoutRef<T>, "as" | "ref">;

/**
 * Below-the-fold editorial text block that fades in (opacity + 16 px, `reveal` 480 ms) when it enters
 * the viewport. Never on product cards, prices, labels, captions or photographs of pieces, and never on
 * Home outside the Sutra (§5.9).
 */
export function Reveal<T extends ElementType = "div">({ as, ...rest }: RevealProps<T>) {
  const ref = useReveal<HTMLElement>();
  const Tag: ElementType = as ?? "div";
  return <Tag ref={ref} {...rest} />;
}
