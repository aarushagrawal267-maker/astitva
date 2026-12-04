import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEMO_CERTIFICATES, formatDate } from "@/components/account/demo-data";
import { Seal } from "@/components/heritage/seal";
import { DemoBadge } from "@/components/ui/demo-badge";
import { Link } from "@/components/ui/link";
import { TextLink } from "@/components/system";

type Params = Promise<{ certificateId: string }>;

export function generateStaticParams() {
  return DEMO_CERTIFICATES.map((c) => ({ certificateId: c.id }));
}

export const metadata: Metadata = { title: "Certificate" };

export default async function CertificatePage({ params }: { params: Params }) {
  const { certificateId } = await params;
  const c = DEMO_CERTIFICATES.find((x) => x.id === certificateId);
  if (!c) notFound();
  return (
    <div className="grid gap-10">
      <nav aria-label="Breadcrumb">
        <TextLink href="/account/certificates">
          Your collection
        </TextLink>
      </nav>
      <article
        className="relative grid gap-8 border border-line-strong bg-surface-raised px-6 py-10 sm:px-12 sm:py-14"
        data-testid="certificate"
      >
        <DemoBadge placement="overlay" label="Demonstration" className="absolute top-4 right-4" />
        <div className="grid justify-items-center gap-4 text-center">
          <Seal size={72} label={null} />
          <p className="type-label text-text-muted">Certificate of making · demonstration, not valid</p>
          <h1 className="type-h1 text-ink">{c.pieceTitle}</h1>
          <p className="type-label" translate="no">
            {c.code}
          </p>
        </div>
        <dl className="grid gap-6 border-t border-line pt-8 sm:grid-cols-2">
          {[
            ["Serial", c.serial],
            ["Craft", c.craft],
            ["Made by", `${c.maker} (${c.makerDistrict})`],
            ["Materials", c.materials.join(", ")],
            ["Made", c.madeBetween],
            ["Signed", formatDate(c.signedOn)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="type-label text-text-muted">{k}</dt>
              <dd className="mt-1 type-body">{v}</dd>
            </div>
          ))}
        </dl>
      </article>
      <p className="type-small text-text-muted">
        Anyone can check a certificate at <Link href={`/verify/${c.code}`}>the verification page</Link> with its code.{" "}
        <Link href={`/piece/${c.pieceSlug}`}>See the piece</Link>.
      </p>
    </div>
  );
}
