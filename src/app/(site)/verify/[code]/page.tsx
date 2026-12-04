import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { Link } from "@/components/ui";
import {
  lookup, VerdictBand, CertificateFolio, RestrictedRecord, SupersededRecord, NotFoundHelp, CheckItYourself, RegisterLine,
} from "@/components/provenance";
import "@/components/provenance/provenance.css";

type Params = Promise<{ code: string }>;

export const metadata: Metadata = {
  title: "Certificate check",
  description: "The register's answer for one ASTITVA certificate code.",
  robots: { index: false, follow: false },
};

async function Result({ params }: { params: Params }) {
  const { code } = await params;
  const c = lookup(decodeURIComponent(code));
  // "Checked at" is the time of this request, never a prerendered one (Cache Components: io() first).
  await io();
  const checkedAt = new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) + " IST";
  const known = c.state !== "NOT_FOUND" && c.state !== "MALFORMED";
  return (
    <>
      <VerdictBand state={c.state} code={c.code} checkedAt={checkedAt} demo={c.isDemo} />
      {known && <RegisterLine c={c} />}
      <p className="verify-warning muted">Trust this page only when you open it yourself, from the card or by typing the address /verify. A screenshot or a forwarded link is not a check.</p>
      {(c.state === "ACTIVE" || c.state === "DEMO") && <CertificateFolio c={c} />}
      {(c.state === "SUSPENDED" || c.state === "REVOKED") && <RestrictedRecord c={c} />}
      {c.state === "SUPERSEDED" && <SupersededRecord c={c} />}
      {!known && <NotFoundHelp malformed={c.state === "MALFORMED"} />}
      {(c.state === "ACTIVE" || c.state === "DEMO" || c.state === "SUPERSEDED") && <CheckItYourself c={c.current ?? c} />}
    </>
  );
}

export default function VerifyResultPage({ params }: { params: Params }) {
  return (
    <div className="verify-col">
      <p className="verify-eyebrow">The Register</p>
      <Suspense fallback={<p>Checking the register…</p>}><Result params={params} /></Suspense>
      <p style={{ marginTop: 48 }}><Link href="/verify" variant="standalone">Check another code</Link></p>
    </div>
  );
}
