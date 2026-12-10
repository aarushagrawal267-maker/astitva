import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountPage, ACCOUNT_CRUMB } from "@/components/account/account-page";
import { DEMO_CERTIFICATES, formatDate } from "@/components/account/demo-data";
import { Seal } from "@/components/heritage/seal";
import { Section, TextLink } from "@/components/system";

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
    <AccountPage
      breadcrumb={[ACCOUNT_CRUMB, { label: "Your collection", href: "/account/certificates" }]}
      title={c.pieceTitle}
      standfirst="Your certificate of making, signed by the maker and the house. Keep its code with the piece."
    >
      <Section contained={false} aria-label="Certificate">
        <article
          className="grid gap-8 border border-line-strong bg-surface-raised px-6 py-10 sm:px-12 sm:py-14"
          data-testid="certificate"
        >
          <div className="grid justify-items-center gap-4 text-center">
            <Seal size={72} label={null} />
            <p className="type-label text-text-muted">Certificate of making · demonstration, not valid</p>
            <h2 className="type-h2 text-text">{c.pieceTitle}</h2>
            <p className="type-label type-numerals" translate="no">
              {c.code}
            </p>
          </div>
          <dl className="grid gap-x-8 gap-y-6 border-t border-line pt-8 sm:grid-cols-2">
            {[
              ["Serial", c.serial],
              ["Craft", c.craft],
              ["Made by", c.makerName],
              ["Workshop", c.makerDistrict],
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
          <div className="grid gap-8 pt-2 sm:grid-cols-2">
            {["Signed by the maker", "Signed for the house"].map((line) => (
              <div key={line}>
                <div aria-hidden="true" className="h-12 border-b border-line-strong" />
                <p className="mt-2 type-small text-text-muted">{line}</p>
              </div>
            ))}
          </div>
        </article>
      </Section>
      <Section contained={false}>
        <p className="max-w-[52ch] type-small text-text-muted">
          Anyone can check this certificate with its code, without signing in.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-8 gap-y-3">
          <TextLink href={`/verify/${c.code}`}>Check this certificate</TextLink>
          <TextLink href={`/piece/${c.pieceSlug}`}>See the piece</TextLink>
        </div>
      </Section>
    </AccountPage>
  );
}
