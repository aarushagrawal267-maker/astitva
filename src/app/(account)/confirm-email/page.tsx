import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthAside, AuthFrame, HELP_BLOCK } from "@/components/account/account-chrome";
import { LinkProblem } from "@/components/account/link-problem";
import { ConfirmEmailFromQuery } from "@/components/account/query-islands";
import { TextLink } from "@/components/system";

export const metadata: Metadata = {
  title: "Confirm your email",
  referrer: "no-referrer",
};

/** Static page; ?token= is read in the browser. */
export default function ConfirmEmailPage() {
  return (
    <AuthFrame
      title="Confirm your email"
      lede="One step remains: confirm that this email address is yours."
      aside={
        <AuthAside
          blocks={[
            {
              title: "Why we ask",
              text: "Certificates and privacy requests open once the address is confirmed, so they only ever reach you.",
            },
            HELP_BLOCK,
          ]}
        />
      }
    >
      <Suspense fallback={<p className="type-body">Checking the link…</p>}>
        <ConfirmEmailFromQuery
          problem={
            <LinkProblem
              heading="This link is incomplete"
              action={<TextLink href="/login">Sign in</TextLink>}
            >
              Open the link from the email again, or copy the whole address into the browser. Confirmation
              links work once and last 24 hours.
            </LinkProblem>
          }
        />
      </Suspense>
    </AuthFrame>
  );
}
