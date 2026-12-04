import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFrame } from "@/components/account/account-chrome";
import { LinkProblem } from "@/components/account/link-problem";
import { ResetPasswordFromQuery } from "@/components/account/query-islands";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The token must never leak to another site through the Referer header.
  referrer: "no-referrer",
};

/** Static page; ?token= is read in the browser. */
export default function ResetPasswordPage() {
  return (
    <AuthFrame
      title="Choose a new password"
      lede="Once it is set, you will be signed out on every device, and we will email you to say the password has changed."
    >
      <Suspense fallback={<p className="type-body">Checking the link…</p>}>
        <ResetPasswordFromQuery
          problem={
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
          }
        />
      </Suspense>
    </AuthFrame>
  );
}
