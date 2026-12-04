import type { Metadata } from "next";
import { AuthAside, AuthFrame } from "@/components/account/account-chrome";
import { LoginForm } from "@/components/account/login-form";
import { safeReturnPath } from "@/components/account/validation";

export const metadata: Metadata = { title: "Sign in" };

// Per-request: it reads ?next= (a same-site path only) and renders in full on the server.
export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeReturnPath((await searchParams)["next"]);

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
