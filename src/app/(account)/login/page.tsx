import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthAside, AuthFrame } from "@/components/account/account-chrome";
import { LoginForm } from "@/components/account/login-form";
import { safeReturnPath } from "@/components/account/validation";
import { getRequestContext } from "@/server/modules/identity";

export const metadata: Metadata = { title: "Sign in" };

// Per-request: it reads the session (a signed-in visitor goes straight on) and ?next=. Rendering in full
// on the server keeps the form usable without JavaScript (no streamed fallback to swap).
export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, ctx] = await Promise.all([searchParams, getRequestContext({ surface: "public" })]);
  const next = safeReturnPath(params["next"]);
  if (ctx.actor.kind === "customer") redirect(next);

  return (
    <AuthFrame
      title="Sign in"
      lede="Follow the making of your pieces, keep their certificates in one place and write to the house."
      aside={
        <AuthAside
          items={[
            { lead: "New to the house?", href: "/register", label: "Create an account" },
            { lead: "Commissioned a piece as a guest?", href: "/track", label: "Track an order" },
          ]}
        />
      }
    >
      <LoginForm next={next} />
    </AuthFrame>
  );
}
