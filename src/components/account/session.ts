import "server-only";
import { redirect } from "next/navigation";
import { getRequestContext } from "@/server/modules/identity";

/**
 * The account session guard (§6.1): run in account/layout.tsx and again in every account data call,
 * because a layout does not re-run on client navigation and does not protect its pages' data.
 * Anything but a signed-in customer goes to /login and comes back afterwards. Staff sessions never
 * count here (§10.4: the staff cookie is valid only on /admin).
 */
export async function requireCustomer(returnTo: string = "/account") {
  const ctx = await getRequestContext({ surface: "public" });
  if (ctx.actor.kind !== "customer") {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  return { ctx, actor: ctx.actor };
}
