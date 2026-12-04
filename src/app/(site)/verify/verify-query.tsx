"use client";
/**
 * The GET form target (/verify?code=…, works without the verify island's JavaScript): sends the code
 * to its /verify/[CODE] page, or answers it here when that page does not exist (static export,
 * components/provenance/routes.ts). Without ?code= it shows the verify page itself (`children`).
 */
import { useEffect, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { VerifyResult, hasVerifyPage, verifyTarget } from "@/components/provenance";

export function VerifyQuery({ children }: { children: ReactNode }) {
  const router = useRouter();
  const raw = (useSearchParams().get("code") ?? "").trim();
  const target = raw ? verifyTarget(raw) : "";
  const redirect = Boolean(target) && hasVerifyPage(target);

  useEffect(() => {
    if (redirect) router.replace(`/verify/${encodeURIComponent(target)}`);
  }, [redirect, router, target]);

  if (!target || redirect) return <>{children}</>;
  return <VerifyResult code={target} />;
}
