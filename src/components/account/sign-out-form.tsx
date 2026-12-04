"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";

/**
 * Sign out. FRONTEND-ONLY MODE: there is no session to end, so it returns to /login. When identity is
 * wired this becomes a POST form (no state-changing GET, §10.6).
 */
export function SignOutForm({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className={className}>
      <Button
        variant="secondary"
        pending={pending}
        pendingLabel="Signing out…"
        data-testid="sign-out"
        onClick={() => startTransition(() => router.push("/login"))}
      >
        Sign out
      </Button>
    </div>
  );
}
