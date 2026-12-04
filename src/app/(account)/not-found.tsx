import { Link } from "@/components/ui/link";

/** (account) not-found (§6.1). The house language, one next step. */
export default function AccountNotFound() {
  return (
    <div className="container-content py-16 lg:py-24">
      <div className="max-w-[40rem]">
        <h1 className="type-h1 text-ink">There is nothing at this address</h1>
        <p className="mt-6 type-body-l">The link may be out of date, or the page may have moved.</p>
        <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-2">
          <li>
            <Link href="/account" variant="standalone">
              Your account
            </Link>
          </li>
          <li>
            <Link href="/" variant="standalone">
              The house
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}
