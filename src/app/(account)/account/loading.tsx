import { Skeleton } from "@/components/ui/skeleton";

/** Account data is live (§3.1 Loading): flat --sandstone-tint blocks at final geometry, after 300 ms. */
export default function AccountLoading() {
  return (
    <div aria-busy="true" className="grid gap-16">
      <span className="sr-only" role="status">
        Loading your account
      </span>
      <div className="grid gap-6">
        <Skeleton className="block h-14 w-2/3 max-w-[28rem]" />
        <Skeleton className="block h-6 w-1/2 max-w-[20rem]" />
      </div>
      <div className="grid gap-4 border-t border-line pt-8">
        <Skeleton className="block h-8 w-40" />
        <Skeleton className="block h-24 w-full max-w-[52ch]" />
      </div>
    </div>
  );
}
