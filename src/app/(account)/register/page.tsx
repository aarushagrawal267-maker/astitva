import type { Metadata } from "next";
import { AuthAside, AuthFrame } from "@/components/account/account-chrome";
import { RegisterForm } from "@/components/account/register-form";

export const metadata: Metadata = { title: "Create an account" };

// Preview: nothing is submitted to a server, so the Turnstile widget is not loaded. Pass the site key
// (NEXT_PUBLIC_TURNSTILE_SITE_KEY) here once the identity Server Actions verify it.
const turnstileSiteKey: string | undefined = undefined;

export default function RegisterPage() {
  return (
    <AuthFrame
      title="Create an account"
      lede="An account is optional: you can commission a piece as a guest. With one, you can follow each piece from the workshop and keep its certificate in one place."
      aside={
        <AuthAside
          blocks={[
            {
              title: "Already have an account?",
              text: "Sign in to follow your pieces and keep their certificates.",
              link: { href: "/login", label: "Sign in" },
            },
            {
              title: "Your information",
              text: "How the house keeps your name, your email and the record of your pieces.",
              link: { href: "/legal/privacy", label: "Read the privacy notice" },
            },
          ]}
        />
      }
    >
      <RegisterForm turnstileSiteKey={turnstileSiteKey} />
    </AuthFrame>
  );
}
