/**
 * /.well-known/security.txt (RFC 9116; §2 "Security contact for responsible disclosure").
 * Contact comes from SECURITY_CONTACT (a `mailto:` or `https:` URI, set by the founders before
 * launch); until then it points at the site's contact page. Expires is always in the future (the
 * route renders per request) so the file never goes stale between deploys.
 */

export const SECURITY_TXT_TTL_DAYS = 180;

export function securityContact(raw: string | undefined, appOrigin: string): string {
  const v = (raw ?? "").trim();
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(v)) return v;
  if (/^https:\/\/\S+$/i.test(v)) return v;
  return `${appOrigin}/contact`;
}

export function buildSecurityTxt(input: { contact: string; appOrigin: string; now: Date }): string {
  const expires = new Date(input.now.getTime() + SECURITY_TXT_TTL_DAYS * 86_400_000);
  // RFC 9116 wants an ISO 8601 date-time; drop milliseconds.
  const expiresIso = expires.toISOString().replace(/\.\d{3}Z$/, "Z");
  return [
    `Contact: ${input.contact}`,
    `Expires: ${expiresIso}`,
    "Preferred-Languages: en",
    `Canonical: ${input.appOrigin}/.well-known/security.txt`,
    "",
  ].join("\n");
}
