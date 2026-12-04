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
      aside={<AuthAside items={[{ lead: "Already have an account?", href: "/login", label: "Sign in" }]} />}
    >
      <RegisterForm turnstileSiteKey={turnstileSiteKey} />
    </AuthFrame>
  );
}
