import type { Metadata } from "next";
import { AuthAside, AuthFrame } from "@/components/account/account-chrome";
import { ForgotPasswordForm } from "@/components/account/forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

const turnstileSiteKey = process.env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"] || undefined;

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      title="Reset your password"
      lede="Enter the email address you sign in with. If it belongs to an account, we will send a link to set a new password."
      aside={<AuthAside items={[{ lead: "Remembered it?", href: "/login", label: "Return to sign in" }]} />}
    >
      <ForgotPasswordForm turnstileSiteKey={turnstileSiteKey} />
    </AuthFrame>
  );
}
