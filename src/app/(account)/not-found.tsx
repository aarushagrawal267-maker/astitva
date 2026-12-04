import { PageHeader, TextLink } from "@/components/system";

/** (account) not-found (§6.1). The house language, one next step, in the same PageHeader pattern. */
export default function AccountNotFound() {
  return (
    <PageHeader
      label="Page not found"
      title="There is nothing at this address"
      standfirst="The link may be out of date, or the page may have moved."
      actions={
        <ul className="flex flex-wrap gap-x-8 gap-y-2">
          <li>
            <TextLink href="/account">Your account</TextLink>
          </li>
          <li>
            <TextLink href="/">The house</TextLink>
          </li>
        </ul>
      }
    />
  );
}
