import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_CERTIFICATES, formatDate } from "@/components/account/demo-data";
import { Section } from "@/components/system";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = { title: "Your collection" };

export default function CertificatesPage() {
  return (
    <AccountPage title="Your collection" standfirst="A certificate for every piece you own, signed by its maker and the house.">
      <Section contained={false}>
        <ul className="grid border-t border-line">
          {DEMO_CERTIFICATES.map((c) => (
            <li key={c.id} className="grid gap-2 border-b border-line py-8">
              <p className="type-label text-text-muted" translate="no">
                {c.code}
              </p>
              <h2 className="type-card-title text-ink">
                <Link href={`/account/certificates/${c.id}`} variant="plain">
                  {c.pieceTitle}
                </Link>
              </h2>
              <p className="type-small text-text-muted">Signed {formatDate(c.signedOn)}</p>
            </li>
          ))}
        </ul>
      </Section>
    </AccountPage>
  );
}
