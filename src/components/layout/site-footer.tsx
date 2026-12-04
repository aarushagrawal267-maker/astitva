/**
 * The footer: a colophon on --teak (§4.7, §4.7.1, §5B.5). The signature thread on its top edge is its
 * only ceremonial element (no wordmark, seal or tagline). Then the optional "Where next" row, the five
 * link columns (disclosures on mobile except Client care), the newsletter slot, the seller block and
 * "Return to top". Server component with three tiny client islands. No reveal motion.
 */
import NextLink from "next/link";
import type { ReactNode } from "react";
import { SignatureThread } from "@/components/heritage/signature-thread";
import { ArrowRightIcon } from "@/components/ui/icons";
import { ViewingPreferencesSheet } from "@/components/ui/viewing-preferences";
import { shellCopy } from "@/messages/en/shell";
import { CookieSettingsButton, ReturnToTop } from "./footer-actions";
import { ChevronDownGlyph } from "./shell-icons";
import type { FooterColumn, SellerInfo, WhereNext } from "./types";

export interface SiteFooterProps {
  columns: FooterColumn[];
  seller: SellerInfo;
  whereNext?: WhereNext;
  /** The newsletter form (double opt-in), supplied by the newsletter module (§4.8). */
  newsletter?: ReactNode;
  /** Suppress the thread when a sacred-figure image is within 240 px (§5.6). */
  suppressThread?: boolean;
}

function ColumnLinks({ column }: { column: FooterColumn }) {
  return (
    <ul className="footer-col__links">
      {column.links.map((link) => (
        <li key={link.href}>
          <NextLink href={link.href} prefetch={false} className="link-standalone">
            <span className="link-label">{link.label}</span>
          </NextLink>
        </li>
      ))}
      {column.withPreferenceControls ? (
        <>
          <li>
            <ViewingPreferencesSheet trigger={<button type="button">{shellCopy.viewingPreferences}</button>} />
          </li>
          <li>
            <CookieSettingsButton />
          </li>
        </>
      ) : null}
    </ul>
  );
}

export function SiteFooter({ columns, seller, whereNext, newsletter, suppressThread = false }: SiteFooterProps) {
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
    <footer className="site-footer" data-ground="teak">
      {suppressThread ? null : <SignatureThread tone="sandstone" />}
      <div className="container-content">
        {whereNext ? (
          <nav aria-label={shellCopy.whereNextLabel} className="site-footer__where">
            <p className="footer-col__heading">{shellCopy.whereNextLabel}</p>
            {whereNext.map((link) => (
              <NextLink key={link.href} href={link.href} prefetch={false} className="site-footer__where-link">
                <span>{link.label}</span>
                <ArrowRightIcon />
              </NextLink>
            ))}
          </nav>
        ) : null}

        <nav aria-label={shellCopy.footerNavLabel} className="site-footer__columns">
          {columns.map((column) => (
            <div key={column.id} className="footer-col">
              <div className="footer-col--static" data-collapsible={column.alwaysOpen ? undefined : ""}>
                <h2 className="footer-col__heading">{column.heading}</h2>
                <ColumnLinks column={column} />
              </div>
              {column.alwaysOpen ? null : (
                <details className="footer-col--disclosure">
                  <summary>
                    <h2 className="footer-col__heading">{column.heading}</h2>
                    <ChevronDownGlyph />
                  </summary>
                  <ColumnLinks column={column} />
                </details>
              )}
            </div>
          ))}
        </nav>

        <div className="site-footer__lower">
          {newsletter ? <div className="site-footer__newsletter">{newsletter}</div> : null}
          <section className="site-footer__seller" aria-labelledby="footer-seller">
            <h2 id="footer-seller" className="footer-col__heading">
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
            {seller.instagram ? (
              <p className="type-small mt-4">
                <a className="link" href={seller.instagram.href} rel="noopener">
                  Instagram · {seller.instagram.handle}
                </a>
              </p>
            ) : null}
          </section>
        </div>

        <div className="site-footer__base">
          <ReturnToTop />
        </div>
      </div>
    </footer>
  );
}
