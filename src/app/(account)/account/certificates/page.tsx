import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_CERTIFICATES, formatDate } from "@/components/account/demo-data";
import { RecordList } from "@/components/account/record-list";
import { Section, TextLink } from "@/components/system";
import { getCraft, getPiece } from "@/content";

export const metadata: Metadata = { title: "Your collection" };

export default function CertificatesPage() {
  const records = DEMO_CERTIFICATES.map((c) => {
    const piece = getPiece(c.pieceSlug);
    const craft = piece ? getCraft(piece.craftSlug) : null;
    return {
      id: c.id,
      href: `/account/certificates/${c.id}`,
      title: c.pieceTitle,
      label: <span translate="no">{c.code}</span>,
      detail: (
        <>
          <p>
            {c.craft} · {c.makerName}, {c.makerDistrict}
          </p>
          <p className="type-small text-text-muted">Signed {formatDate(c.signedOn)}</p>
        </>
      ),
      aside: <p className="type-small text-text-muted">Certificate of making</p>,
      image: { src: piece?.images.hero, fallbackSrc: craft?.image, alt: c.pieceTitle },
    };
  });
  return (
    <AccountPage
      title="Your collection"
      standfirst="A certificate for every piece you own, signed by its maker and the house."
    >
      <Section contained={false}>
        <RecordList records={records} label="Your certificates" testId="certificates-list" />
      </Section>
      <Section contained={false}>
        <p className="max-w-[52ch] type-small text-text-muted">
          Anyone can check a certificate with its code, without signing in.
        </p>
        <div className="mt-3">
          <TextLink href="/verify">Verify a piece</TextLink>
        </div>
      </Section>
    </AccountPage>
  );
}
