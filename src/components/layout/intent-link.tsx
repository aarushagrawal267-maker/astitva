"use client";

/**
 * Menu link that prefetches on intent only (§4.2.1, §6.14): never on viewport entry, but on hover,
 * keyboard focus or touchstart, once per link. Nothing is prefetched under Save-Data.
 */
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ComponentPropsWithoutRef } from "react";

type IntentLinkProps = Omit<ComponentPropsWithoutRef<typeof NextLink>, "prefetch" | "href"> & { href: string };

function saveData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(connection?.saveData);
}

export function IntentLink({ href, onPointerEnter, onFocus, onTouchStart, ...rest }: IntentLinkProps) {
  const router = useRouter();
  const done = useRef(false);
  const prefetch = () => {
    if (done.current || saveData() || !href.startsWith("/")) return;
    done.current = true;
    router.prefetch(href);
  };
  return (
    <NextLink
      href={href}
      prefetch={false}
      onPointerEnter={(e) => {
        prefetch();
        onPointerEnter?.(e);
      }}
      onFocus={(e) => {
        prefetch();
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        prefetch();
        onTouchStart?.(e);
      }}
      {...rest}
    />
  );
}
