import { redirect } from "next/navigation";
import { hrefWith, type SearchParamsRecord } from "@/components/admin/shared/search-params";

/** /admin/audit is a short alias of the §2.8 route /admin/audit-log; filters are kept. */
export default async function AuditAliasPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  redirect(hrefWith("/admin/audit-log", await searchParams, {}));
}
