import { Page } from "@/components/system";
import { Skeleton } from "@/components/ui/skeleton";

export default function AccountLoading() {
  return (
    <Page aria-busy="true" className="grid gap-16 py-16">
      <span className="sr-only" role="status">
        Loading your account
      </span>
      <Skeleton className="block h-14 w-2/3 max-w-[28rem]" />
      <Skeleton className="block h-24 w-full max-w-[52ch]" />
    </Page>
  );
}
