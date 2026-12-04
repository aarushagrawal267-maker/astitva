/** Certificate folio and independent-verification instructions (§3.14.1, §14.8–14.9). Never shows owner, order or price. */
import { Link } from "@/components/ui/link";
import { SealGlyph } from "@/components/heritage";
import type { CertView } from "./model";
import { VERDICT } from "./verdict";
import { TextLink } from "@/components/system/text-link";

function Row({ k, v }: { k: string; v?: string | undefined }) {
  if (!v) return null;
  return (<div className="folio-row"><dt>{k}</dt><dd>{v}</dd></div>);
}

export function RegisterLine({ c }: { c: CertView }) {
  return (
    <p className="register-line tabular" data-testid="register-line">
      Register entry · Version {c.version ?? 1}{c.enteredOn ? ` · Entered ${c.enteredOn}` : ""} · Key {c.keyId}
    </p>
  );
}

/** Full record: ACTIVE and DEMO. */
export function CertificateFolio({ c }: { c: CertView }) {
  const demo = c.isDemo || c.state === "DEMO";
  return (
    <section className="folio" aria-labelledby="folio-h" data-testid="folio">
      <div className="folio-head">
        <h2 id="folio-h" className="type-h3 text-ink">{c.title ?? "The record"}</h2>
      </div>
      <div className="folio-seal"><SealGlyph label={demo ? "Sample seal, demonstration" : "ASTITVA register seal"} /></div>
      <dl className="folio-grid">
        <Row k="Serial" v={c.serial} />
        <Row k="Where the serial is marked" v={c.serialLocation} />
        <Row k="Craft" v={c.craft} />
        <Row k="Region" v={c.region} />
        <Row k="Edition" v={c.edition} />
        <Row k="Made" v={c.madeOn ? `${c.madeOn} · New work, not an antiquity` : "New work, not an antiquity"} />
      </dl>
      {c.makers && c.makers.length > 0 && (
        <>
          <h3 className="type-h4">Makers</h3>
          <ul className="folio-makers">
            {c.makers.map((m) => (
              <li key={m.name}>{m.slug ? <Link href={`/artisans/${m.slug}`}>{m.name}</Link> : m.name}{m.role ? <span className="muted"> · {m.role}</span> : null}</li>
            ))}
          </ul>
        </>
      )}
      <p className="folio-sig muted">Signature check: not run in this preview. Key {c.keyId}.</p>
    </section>
  );
}

/** Restricted record: SUSPENDED and REVOKED show serial and craft only; no maker details. */
export function RestrictedRecord({ c }: { c: CertView }) {
  return (
    <section className="folio folio-restricted" aria-label="Certificate status" data-testid="restricted">
      <dl className="folio-grid">
        <Row k="Reason" v={c.reasonCategory} />
        <Row k="Date" v={c.reasonDate} />
        <Row k="Serial" v={c.serial} />
        {c.state === "SUSPENDED" && <Row k="Craft" v={c.craft} />}
      </dl>
      <p><TextLink href="/contact">Contact the register</TextLink></p>
    </section>
  );
}

export function SupersededRecord({ c }: { c: CertView }) {
  const cur = c.current;
  return (
    <section className="folio" aria-labelledby="sup-h" data-testid="superseded">
      <dl className="folio-grid"><Row k="Replaced on" v={c.reasonDate} /><Row k="Reason" v={c.reasonCategory} /></dl>
      <h2 id="sup-h" className="type-h3 text-ink">The current version</h2>
      {cur ? (
        <>
          <p className="current-state" data-state={cur.state}>Current version: {VERDICT[cur.state].h1}</p>
          {cur.state === "SUSPENDED" || cur.state === "REVOKED" ? <RestrictedRecord c={cur} /> : <CertificateFolio c={cur} />}
          {cur.code && <p><TextLink href={`/verify/${cur.code}`}>Open the current version</TextLink></p>}
        </>
      ) : <p>The current version could not be loaded. Contact the register.</p>}
    </section>
  );
}

export function NotFoundHelp({ malformed }: { malformed: boolean }) {
  return (
    <section className="folio" aria-labelledby="nf-h">
      <h2 id="nf-h" className="type-h3 text-ink">Check the code</h2>
      <ul className="plain-list">
        <li>The code is 13 characters, printed on the certificate card as XXXX-XXXX-XXXX-X.</li>
        <li>I and L read as 1; O reads as 0.</li>
        {!malformed && <li>A piece that cannot be verified should be treated with caution.</li>}
      </ul>
      <p className="flex flex-wrap gap-x-8 gap-y-2"><TextLink href="/verify">Try another code</TextLink><TextLink href="/contact">Contact the register</TextLink></p>
    </section>
  );
}

export function CheckItYourself({ c }: { c: CertView }) {
  return (
    <details className="check-yourself" data-testid="check-yourself">
      <summary>Check it yourself</summary>
      <ol>
        <li>Fetch this certificate&rsquo;s record and the published key file at <code>/.well-known/astitva-certificate-keys.json</code>.</li>
        <li>Find key <code>{c.keyId}</code>. A signature by a withdrawn (compromised) key proves nothing on its own; rely on the re-signed current version.</li>
        <li>Canonicalise the payload (RFC 8785) and verify the Ed25519 signature.</li>
        <li>For each maker, normalise the name on the card to Unicode NFC, trim it, and compare SHA-256 of <code>nameSalt|name</code> with <code>nameDigest</code>.</li>
        <li>Confirm the register state is current. For a replaced code, repeat on the current version.</li>
      </ol>
      {c.payload !== undefined && (
        <>
          <p className="muted">Signed payload (demonstration):</p>
          <pre className="payload">{JSON.stringify(c.payload, null, 2)}</pre>
        </>
      )}
      <p><TextLink href="/authenticity">How authenticity works</TextLink></p>
    </details>
  );
}
