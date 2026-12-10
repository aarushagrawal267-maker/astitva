/**
 * The public header (RESTRUCTURE_PLAN §1, §2). Server component; client islands for the navigation,
 * the account menu, search, the bag and the mobile menu.
 *
 * ≥1024 px, two rows on the page grid:
 *   1. the round logo and the ASTITVA wordmark (one link, home) on the left; Search · Account · Bag (n)
 *      on the right, as words;
 *   2. the primary navigation, left-aligned under the wordmark.
 * <1024 px, one row: logo and wordmark, then Search and Bag as icons and a "Menu" button that opens the sheet.
 *
 * Under the header, on every page, the single preview line. Sticky; it slides away on a long scroll
 * down and returns on scroll up (HeaderController writes html[data-header]).
 */
import NextLink from "next/link";
import { BagDrawer } from "@/components/commerce";
import { PreviewNotice } from "@/components/system/demo";
import { shellCopy } from "@/messages/en/shell";
import { AccountMenu } from "./account-menu";
import { BagTrigger } from "./bag-trigger";
import { Logo, Wordmark } from "./brand";
import { DesktopNav } from "./desktop-nav";
import { HeaderController } from "./header-controller";
import { MobileMenu } from "./mobile-menu";
import { SearchOverlay } from "./search-overlay";
import type { AccountMenuData, NavItem, NavLink } from "./types";

export interface SiteHeaderProps {
  items: NavItem[];
  mobileSecondary: NavLink[];
  account?: AccountMenuData;
}

export function SiteHeader({ items, mobileSecondary, account }: SiteHeaderProps) {
  return (
    <>
      <header className="hdr" data-site-header="">
        <div className="sys-page hdr__bar">
          <NextLink href="/" prefetch={false} className="hdr__brand" aria-label={shellCopy.homeLabel}>
            <Logo className="hdr__logo" />
            <Wordmark />
          </NextLink>
          <div className="hdr__utils">
            <SearchOverlay />
            <AccountMenu account={account} />
            <BagTrigger />
            <MobileMenu items={items} secondary={mobileSecondary} />
          </div>
        </div>
        <div className="sys-page hdr__navrow">
          <DesktopNav items={items} label={shellCopy.primaryNavLabel} />
        </div>
      </header>
      <PreviewNotice />
      <BagDrawer />
      <HeaderController />
    </>
  );
}
