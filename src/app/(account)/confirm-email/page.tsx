import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFrame } from "@/components/account/account-chrome";
import { LinkProblem } from "@/components/account/link-problem";
import { ConfirmEmailFromQuery } from "@/components/account/query-islands";
import { Link } from "@/components/ui/link";
import { TextLink } from "@/components/system";

export const metadata: Metadata = {
  title: "Confirm your email",
  referrer: "no-referrer",
};

/** Static page; ?token= is read in the browser. */
export default function ConfirmEmailPage() {
  return (
    <AuthFrame title="Confirm your email" lede="One step remains: confirm that this email address is yours.">
      <Suspense fallback={<p className="type-body">Checking the link…</p>}>
        <ConfirmEmailFromQuery
          problem={
            <TextLinkProblem heading="This link is incomplete" action={ <Link href="/login">
                  Sign in
                </TextLink>
              }
            >
              Open the link from the email again, or copy the whole address into the browser. Confirmation links work
              once and last 24 hours.
            </LinkProblem>
          }
        />
      </Suspense>
    </AuthFrame>
  );
}
