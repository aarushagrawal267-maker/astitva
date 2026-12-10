import type { ReactNode } from "react";
import { Plate } from "@/components/system/plate";
import { Link } from "@/components/ui/link";

export interface AccountRecord {
  id: string;
  href: string;
  title: string;
  /** Label line above the title: reference, code or date. */
  label: ReactNode;
  /** One or two lines under the title. */
  detail?: ReactNode;
  /** Right-aligned on wide screens: a price, a status or a link. */
  aside?: ReactNode;
  image: { src?: string | null | undefined; fallbackSrc?: string | null | undefined; alt: string };
}

/**
 * A ruled list of account records (orders, certificates): a 1:1 Plate, the record, and an aside. One
 * style for every list in the account, so Your pieces and Your collection read alike.
 */
export function RecordList({
  records,
  label,
  testId,
}: {
  records: AccountRecord[];
  label: string;
  testId?: string;
}) {
  return (
    <ul className="border-t border-line" aria-label={label} data-testid={testId}>
      {records.map((r) => (
        <li key={r.id} className="account-record">
          <Link href={r.href} variant="plain" tabIndex={-1} aria-hidden="true" className="block">
            <Plate src={r.image.src} fallbackSrc={r.image.fallbackSrc} alt="" aspect="1:1" />
          </Link>
          <div className="grid gap-1.5">
            <p className="type-label text-text-muted">{r.label}</p>
            <h2 className="type-card-title text-text">
              <Link href={r.href} variant="nav">
                {r.title}
              </Link>
            </h2>
            {r.detail ? <div className="grid gap-1 type-body">{r.detail}</div> : null}
          </div>
          {r.aside ? <div className="account-record__aside">{r.aside}</div> : null}
        </li>
      ))}
    </ul>
  );
}
