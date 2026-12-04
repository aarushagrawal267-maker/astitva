"use server";

import { confirmEmail } from "@/server/actions/auth";
import type { FormState } from "@/server/actions/form-state";
import { FIELD, readToken } from "@/components/account/validation";

const LINK_FAILED = "This link has expired or has already been used.";

/**
 * useActionState adapter for the /confirm-email button. The token is consumed here, by POST, never by
 * opening the link (§10.2). Identity owns the outcome and its wording.
 */
export async function confirmEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formData.get(FIELD.token);
  const token = readToken(typeof raw === "string" ? raw : null);
  if (!token) return { status: "error", message: LINK_FAILED };
  return confirmEmail(token);
}
