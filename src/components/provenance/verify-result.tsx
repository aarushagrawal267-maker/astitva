/**
 * The register's answer for one code (§5B.12): the verdict as the PageHeader, then the record and
 * help in a Section. Pure (no hooks, no I/O), so /verify/[code] prerenders it and /verify renders it
 * in the browser for codes without a prerendered page (static export, ./routes.ts).
 */
import { Section } from "@/components/system/section";
import { TextLink } from "@/components/system/text-link";
import { CheckedAt } from "./checked-at";
import { CertificateFolio, CheckItYourself, NotFoundHelp, RegisterLine, RestrictedRecord, SupersededRecord } from "./folio";
import { lookup } from "./model";
import { VerdictBand } from "./verdict";

export function VerifyResult({ code }: { code: string }) {
  const c = lookup(code);
  const known = c.state !== "NOT_FOUND" && c.state !== "MALFORMED";
  return (
    <>
      <VerdictBand state={c.state} code={c.code} checkedAt={<CheckedAt />} demo={c.isDemo} />
      <Section aria-label="The record">
        <div className="verify-narrow">
          {known && <RegisterLine c={c} />}
          <p className="verify-warning muted">Trust this page only when you open it yourself, from the card or by typing the address /verify. A screenshot or a forwarded link is not a check.</p>
          {(c.state === "ACTIVE" || c.state === "DEMO") && <CertificateFolio c={c} />}
          {(c.state === "SUSPENDED" || c.state === "REVOKED") && <RestrictedRecord c={c} />}
          {c.state === "SUPERSEDED" && <SupersededRecord c={c} />}
          {!known && <NotFoundHelp malformed={c.state === "MALFORMED"} />}
          {(c.state === "ACTIVE" || c.state === "DEMO" || c.state === "SUPERSEDED") && <CheckItYourself c={c.current ?? c} />}
          <p className="verify-again">
            <TextLink href="/verify">Check another code</TextLink>
          </p>
        </div>
      </Section>
    </>
  );
}
