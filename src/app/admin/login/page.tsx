import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffLoginFlow } from "@/components/admin/auth/staff-login-flow";
import { getRequestContext } from "@/server/modules/identity";

export const metadata: Metadata = { title: "Staff sign-in" };

/** /admin/login (§2.8, §10.4): the only place a staff session is created. */
export default async function AdminLoginPage() {
  const ctx = await getRequestContext();
  if (ctx.actor.kind === "staff") redirect("/admin");
  return (
    <main className="admin-auth">
      <StaffLoginFlow />
    </main>
  );
}
