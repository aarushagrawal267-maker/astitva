/**
 * The register's answer for one code (§5B.12): the verdict as the PageHeader, then the record in a
 * Section (plate and certificate sheet, or what the state means), then "Check it yourself" in a
 * sandstone Section. Pure (no hooks, no I/O), so /verify/[code] prerenders it and /verify renders it
 * in the browser for codes without a prerendered page (static export, ./routes.ts).
 */
import { Section } from "@/components/system/section";
import { TextLink } from "@/components/system/text-link";
import { CheckedAt } from "./checked-at";
import { CertificateFolio, CheckItYourself, NotFoundHelp, RestrictedRecord, SupersededRecord } from "./folio";
import { lookup } from "./model";
import { VerdictBand } from "./verdict";

export function VerifyResult({ code }: { code: string }) {
  const c = lookup(code);
  const known = c.state !== "NOT_FOUND" && c.state !== "MALFORMED";
  const signed = c.state === "ACTIVE" || c.state === "DEMO" || c.state === "SUPERSEDED";
  return (
    <>
      <VerdictBand state={c.state} code={c.code} checkedAt={<CheckedAt />} demo={c.isDemo} />
      <Section aria-label="The record" className="verify-record">
        {(c.state === "ACTIVE" || c.state === "DEMO") && <CertificateFolio c={c} />}
        {(c.state === "SUSPENDED" || c.state === "REVOKED") && <RestrictedRecord c={c} />}
        {c.state === "SUPERSEDED" && <SupersededRecord c={c} />}
        {!known && <NotFoundHelp malformed={c.state === "MALFORMED"} />}
        {known ? (
          <div className="verify-again">
            <TextLink href="/verify">Check another code</TextLink>
          </div>
        ) : null}
      </Section>
      {signed ? (
        <Section tone="sandstone" aria-labelledby="check-h">
          <CheckItYourself c={c.current ?? c} />
        </Section>
      ) : null}
    </>
  );
}
