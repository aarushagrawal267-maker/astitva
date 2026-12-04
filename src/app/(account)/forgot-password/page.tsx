import type { Metadata } from "next";
import { AuthAside, AuthFrame, HELP_BLOCK } from "@/components/account/account-chrome";
import { ForgotPasswordForm } from "@/components/account/forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

// Preview: Turnstile is not loaded until a Server Action verifies it (pass NEXT_PUBLIC_TURNSTILE_SITE_KEY).
const turnstileSiteKey: string | undefined = undefined;

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      title="Reset your password"
      lede="Enter the email address you sign in with. If it belongs to an account, we will send a link to set a new password."
      aside={
        <AuthAside
          blocks={[
            { title: "Remembered it?", link: { href: "/login", label: "Return to sign in" } },
            HELP_BLOCK,
          ]}
        />
      }
    >
      <ForgotPasswordForm turnstileSiteKey={turnstileSiteKey} />
    </AuthFrame>
  );
}
