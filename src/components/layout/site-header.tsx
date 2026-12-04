/**
 * The public header (§4.1, §4.1.1, §4.3, §5B.5). Server component; client islands for the nav row,
 * the account menu, the mobile sheet and the state controller.
 *
 * ≥1024 px: two rows (56 px masthead with the centred wordmark and the utility cluster; 52 px nav row).
 * <1024 px: one 56 px row with Menu, wordmark, Search and Bag. Sticky; states via html[data-header].
 */
import NextLink from "next/link";
import { shellCopy } from "@/messages/en/shell";
import { BagTrigger } from "./bag-trigger";
import { SearchOverlay } from "./search-overlay";
import { ShipToSelector } from "./ship-to";
import { AccountMenu } from "./account-menu";
import { AnnouncementBar } from "./announcement-bar";
import { Monogram, Wordmark } from "./brand";
import { DesktopNav } from "./desktop-nav";
import { HeaderController } from "./header-controller";
import { MobileMenu } from "./mobile-menu";
import { BagGlyph, SearchGlyph } from "./shell-icons";
import type { Announcement, HeaderUtilities, NavItem, NavLink } from "./types";

export interface SiteHeaderProps {
  items: NavItem[];
  mobileSecondary: NavLink[];
  utilities?: HeaderUtilities;
  announcement?: Announcement | null;
}

function SearchControl({ compact = false }: { compact?: boolean }) {
  return (
    <NextLink href="/search" prefetch={false} className="hdr-control" aria-label={compact ? shellCopy.search : undefined}>
      <SearchGlyph />
      {compact ? null : <span className="hdr-desktop">{shellCopy.search}</span>}
    </NextLink>
  );
}

function BagControl({ count, compact = false }: { count: number | null | undefined; compact?: boolean }) {
  const known = typeof count === "number";
  const name = known ? shellCopy.bagAccessible(count) : shellCopy.bag;
  return (
    <NextLink href="/bag" prefetch={false} className="hdr-control" aria-label={name}>
      {/* Mobile and lintel: glyph plus a tabular numeral in one 44 × 44 target; no bubble. */}
      <span className={compact ? "inline-flex items-center gap-1" : "hdr-mobile inline-flex items-center gap-1"} aria-hidden="true">
        <BagGlyph />
        {known ? <span className="hdr-control__count">{count}</span> : null}
      </span>
      {compact ? null : (
        <span className="hdr-desktop" aria-hidden="true">
          {shellCopy.bag}
          {known ? <span className="hdr-control__count">&nbsp;({count})</span> : null}
        </span>
      )}
    </NextLink>
  );
}

export function SiteHeader({ items, mobileSecondary, utilities = {}, announcement }: SiteHeaderProps) {
  return (
    <>
      {announcement ? <AnnouncementBar announcement={announcement} /> : null}
      <header className="site-header" data-site-header="">
        <div className="site-header__ground" aria-hidden="true" />
        <div className="site-header__row site-header__top container-content">
          <div className="site-header__start">
            <MobileMenu items={items} secondary={mobileSecondary} shipTo={utilities.shipTo} />
          </div>
          <NextLink href="/" prefetch={false} className="site-header__home" aria-label={shellCopy.homeLabel}>
            <Wordmark />
          </NextLink>
          <div className="site-header__end">
            {utilities.search ?? <SearchOverlay />}
            <span className="hdr-desktop">{utilities.shipTo ?? <ShipToSelector />}</span>
            <AccountMenu account={utilities.account} />
            <BagTrigger />
          </div>
        </div>
        <DesktopNav
          items={items}
          label={shellCopy.primaryNavLabel}
          lintelStart={
            <NextLink href="/" prefetch={false} className="site-header__home" aria-label={shellCopy.homeLabel}>
              <Monogram className="size-7" />
            </NextLink>
          }
          lintelEnd={
            <>
              <SearchControl compact />
              <BagTrigger compact />
            </>
          }
        />
      </header>
      <div className="folio-backdrop" aria-hidden="true" />
      <HeaderController />
    </>
  );
}
