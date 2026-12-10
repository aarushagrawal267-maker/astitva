import { Link } from "@/components/ui/link";
import { readySections } from "./nav";
import { SignOutForm } from "./sign-out-form";

/**
 * Below 1024 px the overview is the account menu (§3.22): 56 px ruled rows, no sticky tab bar. Only
 * sections whose pages exist are listed (nav.ts). Sign out closes the list.
 */
export function AccountMobileMenu() {
  const sections = readySections();
  return (
    <nav aria-label="Account" className="lg:hidden" data-testid="account-mobile-menu">
      <p className="mb-4 type-label text-text-muted">Your account</p>
      {sections.length > 0 ? (
        <ul className="border-t border-line">
          {sections.map((section) => (
            <li key={section.href} className="border-b border-line">
              <Link
                href={section.href}
                variant="plain"
                className="flex min-h-16 items-center justify-between gap-4 py-3 text-text no-underline"
              >
                <span className="grid">
                  <span className="type-body">{section.label}</span>
                  <span className="type-small text-text-muted">{section.description}</span>
                </span>
                <span aria-hidden="true" className="text-text-muted">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <SignOutForm className={sections.length > 0 ? "pt-6" : "border-t border-line pt-6"} />
    </nav>
  );
}
