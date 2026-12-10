/**
 * The account preview line: one quiet sentence (Small, --text-muted) at the top of the account's content
 * column. The site chrome already carries the site-wide preview notice; this adds only what is
 * particular to the account (RESTRUCTURE_PLAN §2: no ribbons, no DEMO pills).
 */
export function PreviewBand() {
  return (
    <p role="note" className="type-small text-text-muted" data-testid="account-preview-band">
      Preview: a demonstration account. Nothing here is a real order, and changes stay in this browser.
    </p>
  );
}
