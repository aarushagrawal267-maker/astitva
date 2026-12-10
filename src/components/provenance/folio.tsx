/**
 * The certificate as the register shows it (§3.14.1, §14.8–14.9), built from the page system: the
 * piece in a Plate beside the certificate sheet (a Split), ruled rows, the house seal, and the
 * independent-verification steps. Never shows owner, order or price.
 */
import type { ReactNode } from "react";
import { Seal } from "@/components/heritage/seal";
import { Link } from "@/components/ui/link";
import { Plate } from "@/components/system/plate";
import { SectionHeading } from "@/components/system/section";
import { Split } from "@/components/system/split";
import { TextLink } from "@/components/system/text-link";
import type { CertView } from "./model";
import { VERDICT } from "./verdict";
import { VerifyForm } from "./verify-form";

function Row({ k, children }: { k: string; children?: ReactNode }) {
  if (children === undefined || children === null || children === "") return null;
  return (
    <div className="cert-row">
      <dt>{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function RegisterLine({ c }: { c: CertView }) {
  return (
    <p className="cert-register tabular" data-testid="register-line">
      Register entry · Version {c.version ?? 1}
      {c.enteredOn ? ` · Entered ${c.enteredOn}` : ""} · Key {c.keyId}
    </p>
  );
}

/** The certificate sheet for a full record (ACTIVE and DEMO), without the plate. */
function CertificateSheet({ c }: { c: CertView }) {
  const demo = c.isDemo || c.state === "DEMO";
  return (
    <article className="cert" aria-labelledby={`cert-${c.code}-h`} data-testid="folio">
      <header className="cert-head">
        <div>
          <p className="type-label cert-kind">
            {demo ? "Sample certificate of making" : "Certificate of making"}
          </p>
          <h2 id={`cert-${c.code}-h`} className="type-h2 cert-title">
            {c.title ?? "The record"}
          </h2>
          <RegisterLine c={c} />
        </div>
        <Seal
          size={72}
          tone={c.state === "ACTIVE" ? "olive" : "ink"}
          label={demo ? "Sample seal, demonstration" : "ASTITVA register seal"}
          className="cert-seal"
        />
      </header>
      <dl className="cert-rows">
        <Row k="Serial">{c.serial ? <span className="tabular">{c.serial}</span> : null}</Row>
        <Row k="Serial marked">{c.serialLocation}</Row>
        <Row k="Craft">{c.craft}</Row>
        <Row k="Region">{c.region}</Row>
        <Row k="Edition">{c.edition}</Row>
        <Row k="Made">
          {c.madeOn ? `${c.madeOn} · New work, not an antiquity` : "New work, not an antiquity"}
        </Row>
        {c.makers?.length ? (
          <Row k={c.makers.length > 1 ? "Makers" : "Maker"}>
            <ul className="cert-makers">
              {c.makers.map((m) => (
                <li key={m.name}>
                  {m.slug ? <Link href={`/artisans/${m.slug}`}>{m.name}</Link> : m.name}
                  {m.role ? <span className="cert-muted"> · {m.role}</span> : null}
                </li>
              ))}
            </ul>
          </Row>
        ) : null}
        <Row k="Signature">
          Not checked in this preview <span className="cert-muted">· Key {c.keyId}</span>
        </Row>
      </dl>
      {c.pieceHref ? (
        <div className="cert-links">
          <TextLink href={c.pieceHref}>View the piece</TextLink>
        </div>
      ) : null}
    </article>
  );
}

/** Full record: the piece's plate beside the certificate sheet. */
export function CertificateFolio({ c }: { c: CertView }) {
  return (
    <Split
      className="cert-split"
      aside={
        <Plate
          src={c.image}
          alt={c.title ?? "The piece"}
          caption={[c.title, c.craft].filter(Boolean).join(" · ")}
          demo={c.isDemo}
          sizes="(min-width: 1024px) 40vw, 100vw"
        />
      }
    >
      <CertificateSheet c={c} />
    </Split>
  );
}

const RESTRICTED_NOTE: Partial<Record<CertView["state"], string>> = {
  SUSPENDED:
    "The register has paused this certificate while the house looks into it. Do not buy, sell or insure the piece on the strength of it until the register shows it as current again.",
  REVOKED:
    "The house has withdrawn this certificate. It no longer vouches for any object. If you were offered a piece with this certificate, please tell the register.",
};

/** Restricted record: SUSPENDED and REVOKED show serial and craft only; no maker details. */
export function RestrictedRecord({ c, headingId }: { c: CertView; headingId?: string }) {
  return (
    <Split
      aside={
        <SectionHeading
          id={headingId ?? "restricted-h"}
          label={VERDICT[c.state].status}
          title="What this means"
          intro={RESTRICTED_NOTE[c.state]}
        />
      }
    >
      <article className="cert cert--restricted" aria-label="Certificate status" data-testid="restricted">
        <dl className="cert-rows">
          <Row k="Reason">{c.reasonCategory}</Row>
          <Row k="Date">{c.reasonDate}</Row>
          <Row k="Serial">{c.serial ? <span className="tabular">{c.serial}</span> : null}</Row>
          {c.state === "SUSPENDED" ? <Row k="Craft">{c.craft}</Row> : null}
        </dl>
        <div className="cert-links">
          <TextLink href="/contact">Contact the register</TextLink>
        </div>
      </article>
    </Split>
  );
}

/** A replaced code: when and why, then the register's current version in full. */
export function SupersededRecord({ c }: { c: CertView }) {
  const cur = c.current;
  const when = [
    c.reasonDate ? `on ${c.reasonDate}` : null,
    c.reasonCategory ? `(${c.reasonCategory.toLowerCase()})` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div data-testid="superseded">
      <SectionHeading
        id="sup-h"
        label="Replaced"
        title="The current version"
        intro={
          cur
            ? `This code was replaced ${when}. The register’s current version reads: ${VERDICT[cur.state].h1}.`
            : "The current version could not be loaded. Contact the register."
        }
        {...(cur?.code ? { action: { label: "Open the current version", href: `/verify/${cur.code}` } } : {})}
      />
      {cur ? (
        cur.state === "SUSPENDED" || cur.state === "REVOKED" ? (
          <RestrictedRecord c={cur} headingId="sup-restricted-h" />
        ) : (
          <CertificateFolio c={cur} />
        )
      ) : null}
    </div>
  );
}

/** No record: what to check on the card, and the field to try again. */
export function NotFoundHelp({ malformed }: { malformed: boolean }) {
  return (
    <Split
      aside={
        <SectionHeading
          id="nf-h"
          title="Check the code"
          intro={
            malformed
              ? "Nothing was looked up. Compare each character with the card and try again."
              : "The register has no certificate under this code. Compare it with the card and try again."
          }
        />
      }
    >
      <ul className="cert-tips">
        <li>The code is 13 characters, printed on the certificate card as XXXX-XXXX-XXXX-X.</li>
        <li>I and L read as 1; O reads as 0. Spaces and dashes are ignored.</li>
        {!malformed && <li>A piece that cannot be verified should be treated with caution.</li>}
      </ul>
      <div className="cert-retry">
        <VerifyForm />
      </div>
      <div className="cert-links">
        <TextLink href="/contact">Contact the register</TextLink>
      </div>
    </Split>
  );
}

const STEPS: { title: string; body: (key: string) => ReactNode }[] = [
  {
    title: "Fetch the record and the keys",
    body: () => (
      <>
        Fetch this certificate&rsquo;s record and the published key file at{" "}
        <code>/.well-known/astitva-certificate-keys.json</code>.
      </>
    ),
  },
  {
    title: "Find the signing key",
    body: (key) => (
      <>
        Find key <code>{key}</code>. A signature by a withdrawn (compromised) key proves nothing on its own;
        rely on the re-signed current version.
      </>
    ),
  },
  {
    title: "Verify the signature",
    body: () => <>Canonicalise the payload (RFC 8785) and verify the Ed25519 signature.</>,
  },
  {
    title: "Match the makers",
    body: () => (
      <>
        For each maker, normalise the name on the card to Unicode NFC, trim it, and compare SHA-256 of{" "}
        <code>nameSalt|name</code> with <code>nameDigest</code>.
      </>
    ),
  },
  {
    title: "Confirm the state",
    body: () => (
      <>Confirm the register state is current. For a replaced code, repeat on the current version.</>
    ),
  },
];

/** Independent verification (§14.9): the steps as a numbered ruled list, the signed payload on request. */
export function CheckItYourself({ c }: { c: CertView }) {
  return (
    <Split
      aside={
        <SectionHeading
          id="check-h"
          label="Independent check"
          title="Check it yourself"
          intro="Every certificate is signed by the register. Anyone can confirm it without relying on this website; the technical steps are below."
        />
      }
    >
      <div data-testid="check-yourself">
        <details className="cert-payload">
          <summary>For technical verification</summary>
          <ol className="cert-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span aria-hidden="true" className="cert-steps__n">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="type-h4 cert-steps__title">{s.title}</h3>
                  <p className="cert-steps__body">{s.body(c.keyId ?? "")}</p>
                </div>
              </li>
            ))}
          </ol>
        </details>
        {c.payload !== undefined && (
          <details className="cert-payload">
            <summary>Show the signed payload (demonstration)</summary>
            <pre>{JSON.stringify(c.payload, null, 2)}</pre>
          </details>
        )}
        <div className="cert-links">
          <TextLink href="/authenticity">How authenticity works</TextLink>
        </div>
      </div>
    </Split>
  );
}
