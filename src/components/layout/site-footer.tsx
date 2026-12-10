/**
 * The footer (RESTRUCTURE_PLAN §1, §3; founder changes 10 Dec, §2 and §8): the larger round logo with
 * the wordmark; four link columns (Shop, About Us, Client care, Legal); then ship-to and the newsletter;
 * then the one "Customer care & grievance officer" block (telephone, email, hours); then the base line
 * with the quiet preview note and "Return to top". Server component with small client islands. Same
 * page grid as the header.
 */
import NextLink from "next/link";
import { PREVIEW_SHORT } from "@/components/system/demo";
import { ViewingPreferencesSheet } from "@/components/ui/viewing-preferences";
import { homeCopy, shellCopy } from "@/messages/en/shell";
import { Logo, Wordmark } from "./brand";
import { CookieSettingsButton, ReturnToTop } from "./footer-actions";
import { NewsletterForm } from "./newsletter-form";
import { ShipToSelector } from "./ship-to";
import type { CustomerCare, FooterColumn } from "./types";

export interface SiteFooterProps {
  columns: FooterColumn[];
  customerCare: CustomerCare;
}

export function SiteFooter({ columns, customerCare }: SiteFooterProps) {
  const fields = shellCopy.customerCareFields;
  return (
    <footer className="ftr" data-ground="teak">
      <div className="sys-page">
        <div className="ftr__brand">
          <NextLink href="/" prefetch={false} className="ftr__mark" aria-label={shellCopy.homeLabel}>
            <Logo size="large" className="ftr__logo" />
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

        <section className="ftr__care" aria-labelledby="footer-care" data-customer-care="">
          <h2 id="footer-care" className="ftr__heading">
            {shellCopy.customerCareHeading}
          </h2>
          <dl>
            <div>
              <dt>{fields.phone}</dt>
              <dd>
                <a href={customerCare.phoneHref}>{customerCare.phoneDisplay}</a>
              </dd>
            </div>
            <div>
              <dt>{fields.email}</dt>
              <dd>
                <a href={`mailto:${customerCare.email}`}>{customerCare.email}</a>
              </dd>
            </div>
            <div>
              <dt>{fields.hours}</dt>
              <dd>{customerCare.hours}</dd>
            </div>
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
