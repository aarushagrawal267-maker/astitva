import type { Metadata } from "next";
import { AuthFrame } from "@/components/account/account-chrome";
import { LinkProblem } from "@/components/account/link-problem";
import { ResetPasswordForm } from "@/components/account/reset-password-form";
import { readToken } from "@/components/account/validation";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The token must never leak to another site through the Referer header.
  referrer: "no-referrer",
};

// Reads ?token= per request and renders in full on the server, so the form works without JavaScript.
export const instant = false;

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const token = readToken((await searchParams)["token"]);
  return (
    <AuthFrame
      title="Choose a new password"
      lede="Once it is set, you will be signed out on every device, and we will email you to say the password has changed."
    >
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <LinkProblem
          heading="This link is incomplete"
          action={
            <Link href="/forgot-password" variant="standalone">
              Request a new link
            </Link>
          }
        >
          Open the link from the email again, or copy the whole address into the browser. Reset links work once and
          last 30 minutes.
        </LinkProblem>
      )}
    </AuthFrame>
  );
}
