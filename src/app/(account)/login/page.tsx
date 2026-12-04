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
          blocks={[
            {
              title: "New to the house?",
              text: "An account is optional; you can commission a piece as a guest. With one, you can:",
              points: [
                "Follow each piece through its Making Journal",
                "Keep every certificate of making in one place",
                "Save pieces and write to the house",
              ],
              link: { href: "/register", label: "Create an account" },
            },
            {
              title: "Ordered as a guest?",
              text: "Your order reference and email address are enough to follow it.",
              link: { href: "/track", label: "Track an order" },
            },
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
