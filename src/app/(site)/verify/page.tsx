import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DemoRibbon, Link } from "@/components/ui";
import { VerifyForm, checkCharFor, formatCode, normaliseCode } from "@/components/provenance";
import { demoCertificateCodes, demoStatusCertificates } from "@/content";
import { formatPublicCode, parsePublicCode } from "@/lib/ids";
import "@/components/provenance/provenance.css";

export const metadata: Metadata = {
  title: "Verify a piece",
  description: "Check an ASTITVA certificate code against the register.",
  robots: { index: false, follow: false },
};

/** GET form target: normalise and 303-redirect to /verify/[CODE] (works without JavaScript). */
async function Redirector({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.code) ? sp.code[0] : sp.code;
  if (raw && raw.trim()) {
    const parsed = parsePublicCode(raw);
    const upper = raw.trim().toUpperCase().replace(/\s+/g, "");
    const target = parsed.ok ? formatPublicCode(parsed.code) : formatCode(normaliseCode(upper)) || upper;
    redirect(`/verify/${encodeURIComponent(target)}`);
  }
  return null;
}

const STATUS_LABEL = { SUPERSEDED: "Replaced", SUSPENDED: "Under review", REVOKED: "Withdrawn" } as const;

const notFoundDemo = (() => { const body = "7QX4M2K9TR3B"; return formatCode(body + (checkCharFor(body) ?? "0")); })();

export default function VerifyPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const samples: [string, string][] = [
    ...demoCertificateCodes.slice(0, 1).map((c) => [c, "Demonstration certificate"] as [string, string]),
    ...demoStatusCertificates.map(({ code, status }) => [code, STATUS_LABEL[status]] as [string, string]),
    [notFoundDemo, "Not in the register"],
    ["7QX4-M2K9-TR3B-Z", "Mistyped"],
  ];
  return (
    <div className="verify-col">
      <Suspense fallback={null}><Redirector searchParams={searchParams} /></Suspense>
      <DemoRibbon />
      <p className="verify-eyebrow">The Register</p>
      <h1>Verify a piece</h1>
      <p>Enter the code printed on the certificate card. The check is private: nothing about the owner is ever shown.</p>
      <VerifyForm />
      <p className="muted">Preview: this page checks demonstration codes only. <Link href="/authenticity">How authenticity works</Link></p>
      <section className="demo-codes" aria-labelledby="demo-codes-h">
        <h2 id="demo-codes-h">Sample codes</h2>
        <ul>
          {samples.map(([c, label]) => (
            <li key={c}><Link href={`/verify/${c}`}><span className="tabular">{c}</span></Link> · {label}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
