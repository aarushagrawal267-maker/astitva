/**
 * Reduced shells (§6.1): (shop) gets the round logo and the wordmark, help and a secure-checkout note, and a one-line
 * footer (§4.7.1); root-level system pages (404 / 500 outside (site), maintenance) reuse it with no
 * commerce links. Static, never hides, no motion.
 */
import NextLink from "next/link";
import { shellCopy, shopShellCopy } from "@/messages/en/shell";
import { Logo, Wordmark } from "./brand";

export function ShopHeader({ variant = "shop" }: { variant?: "shop" | "system" }) {
  return (
    <header className="shop-header">
      <div className="shop-header__row container-content">
        <div className="justify-self-start">
          {variant === "shop" ? (
            <NextLink href="/bag" prefetch={false} className="link type-small">
              {shopShellCopy.back}
            </NextLink>
          ) : null}
        </div>
        <NextLink href="/" prefetch={false} className="shop-header__brand" aria-label={shellCopy.homeLabel}>
          <Logo className="shop-header__logo" />
          <Wordmark />
        </NextLink>
        <div className="flex flex-col items-end justify-self-end text-end">
          <NextLink href="/contact" prefetch={false} className="link type-small">
            <span className="hidden sm:inline">{shopShellCopy.help}</span>
            <span className="sm:hidden">{shopShellCopy.helpShort}</span>
          </NextLink>
          {variant === "shop" ? <span className="type-caption hidden sm:block">Secure checkout</span> : null}
        </div>
      </div>
    </header>
  );
}

export function ShopFooter() {
  return (
    <footer className="shop-footer">
      <div className="container-content">
        <nav aria-label={shellCopy.footerNavLabel}>
          <ul>
            {shopShellCopy.footerLinks.map((l) => (
              <li key={l.href}>
                <NextLink href={l.href} prefetch={false}>
                  {l.label}
                </NextLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
