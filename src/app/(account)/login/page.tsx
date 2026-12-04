import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthAside, AuthFrame } from "@/components/account/account-chrome";
import { LoginForm } from "@/components/account/login-form";
import { LoginFormFromQuery } from "@/components/account/query-islands";

export const metadata: Metadata = { title: "Sign in" };

/** Static page; ?next= (a same-site path only) is read in the browser. */
export default function LoginPage() {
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
      <Suspense fallback={<LoginForm next="/account" />}>
        <LoginFormFromQuery />
      </Suspense>
    </AuthFrame>
  );
}
