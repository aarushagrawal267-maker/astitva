import type { Metadata } from "next";
import { AuthFrame } from "@/components/account/account-chrome";
import { ConfirmEmailForm } from "@/components/account/confirm-email-form";
import { LinkProblem } from "@/components/account/link-problem";
import { readToken } from "@/components/account/validation";
import { Link } from "@/components/ui/link";
import { confirmEmailAction } from "./actions";

export const metadata: Metadata = {
  title: "Confirm your email",
  referrer: "no-referrer",
};

// Reads ?token= per request and renders in full on the server, so the button works without JavaScript.
export const instant = false;

export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const token = readToken((await searchParams)["token"]);
  return (
    <AuthFrame title="Confirm your email" lede="One step remains: confirm that this email address is yours.">
      {token ? (
        <ConfirmEmailForm token={token} action={confirmEmailAction} />
      ) : (
        <LinkProblem
          heading="This link is incomplete"
          action={
            <Link href="/login" variant="standalone">
              Sign in
            </Link>
          }
        >
          Open the link from the email again, or copy the whole address into the browser. Confirmation links work
          once and last 24 hours.
        </LinkProblem>
      )}
    </AuthFrame>
  );
}
