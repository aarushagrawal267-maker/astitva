import type { Metadata } from "next";
import { DEMO_CERTIFICATES, formatDate } from "@/components/account/demo-data";
import { AccountPageHeader } from "@/components/account/preview";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = { title: "Your collection" };

export default function CertificatesPage() {
  return (
    <div className="grid gap-12">
      <AccountPageHeader title="Your collection" lede="A certificate for every piece you own, signed by its maker and the house." />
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
    </div>
  );
}
