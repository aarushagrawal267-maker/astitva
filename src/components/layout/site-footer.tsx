/**
 * The footer (RESTRUCTURE_PLAN §1, §3): four link columns (Shop, About Us, Client care, Legal); then
 * ship-to and the newsletter; then the seller details (placeholders until counsel confirms them); then
 * the base line with the quiet preview note and "Return to top". Server component with small client
 * islands. Same page grid as the header.
 */
import NextLink from "next/link";
import { PREVIEW_SHORT } from "@/components/system/demo";
import { ViewingPreferencesSheet } from "@/components/ui/viewing-preferences";
import { homeCopy, shellCopy } from "@/messages/en/shell";
import { Wordmark } from "./brand";
import { CookieSettingsButton, ReturnToTop } from "./footer-actions";
import { NewsletterForm } from "./newsletter-form";
import { ShipToSelector } from "./ship-to";
import type { FooterColumn, SellerInfo } from "./types";

export interface SiteFooterProps {
  columns: FooterColumn[];
  seller: SellerInfo;
}

export function SiteFooter({ columns, seller }: SiteFooterProps) {
  const sellerRows: [string, string | undefined][] = [
    [shellCopy.sellerFields.legalName, seller.legalName],
    [shellCopy.sellerFields.registeredAddress, seller.registeredAddress],
    [shellCopy.sellerFields.customerCare, seller.customerCare],
    [shellCopy.sellerFields.grievanceOfficer, `${seller.grievanceOfficer} · ${seller.grievanceContact}`],
    [shellCopy.sellerFields.gstin, seller.gstin],
    [shellCopy.sellerFields.cin, seller.cin],
    [shellCopy.sellerFields.paymentMethods, seller.paymentMethods],
  ];
  return (
    <footer className="ftr" data-ground="teak">
      <div className="sys-page">
        <div className="ftr__brand">
          <NextLink href="/" prefetch={false} className="ftr__mark" aria-label={shellCopy.homeLabel}>
            <Wordmark />
          </NextLink>
          <p className="ftr__tagline">
            <span lang="hi-Latn">{homeCopy.transliteration}</span>
            <span className="ftr__tagline-meaning">{homeCopy.meaning}</span>
          </p>
        </div>

        <nav aria-label={shellCopy.footerNavLabel} className="ftr__cols">
          {columns.map((column) => (
            <div key={column.id} className="ftr__col">
              <h2 className="ftr__heading">{column.heading}</h2>
              <ul className="ftr__links">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <NextLink href={link.href} prefetch={false} className="ftr__link">
                      {link.label}
                    </NextLink>
                  </li>
                ))}
                {column.withPreferenceControls ? (
                  <>
                    <li>
                      <ViewingPreferencesSheet
                        trigger={
                          <button type="button" className="ftr__link">
                            {shellCopy.viewingPreferences}
                          </button>
                        }
                      />
                    </li>
                    <li>
                      <CookieSettingsButton className="ftr__link" />
                    </li>
                  </>
                ) : null}
              </ul>
            </div>
          ))}
        </nav>

        <div className="ftr__middle">
          <div className="ftr__shipto">
            <h2 className="ftr__heading">Shipping and currency</h2>
            <ShipToSelector />
          </div>
          <NewsletterForm />
        </div>

        <section className="ftr__seller" aria-labelledby="footer-seller">
          <h2 id="footer-seller" className="ftr__heading">
            {shellCopy.sellerHeading}
          </h2>
          <dl>
            {sellerRows
              .filter((row): row is [string, string] => Boolean(row[1]))
              .map(([term, value]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        </section>

        <div className="ftr__base">
          <p>© ASTITVA</p>
          <p className="ftr__preview">{PREVIEW_SHORT}</p>
          <ReturnToTop className="ftr__link" />
        </div>
      </div>
    </footer>
  );
}
