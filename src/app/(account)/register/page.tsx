import type { Metadata } from "next";
import { AuthAside, AuthFrame } from "@/components/account/account-chrome";
import { RegisterForm } from "@/components/account/register-form";

export const metadata: Metadata = { title: "Create an account" };

// Turnstile renders only when a site key is configured (inlined at build time).
const turnstileSiteKey = process.env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"] || undefined;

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
