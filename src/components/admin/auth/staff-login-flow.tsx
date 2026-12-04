"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/server/actions/form-state";
import { staffConfirmEnrollmentAction, staffLoginAction, staffTotpAction } from "@/server/actions/staff-auth";
import { AdminAlert } from "../shared/alert";

const IDLE: FormState = { status: "idle" };

function errorsFor(state: FormState, name: string): string[] | undefined {
  return state.status === "error" ? state.fieldErrors?.[name] : undefined;
}

/**
 * Staff sign-in (§10.4): email and password, then either the TOTP step or, at first login, TOTP
 * enrolment (QR code, the secret for manual entry, and a confirmation code). Each step is a Server
 * Action from the identity module; success redirects to the console.
 */
export function StaffLoginFlow() {
  const [passwordState, passwordAction, passwordPending] = useActionState(staffLoginAction, IDLE);
  const step = passwordState.step === "totp" || passwordState.step === "enroll" ? passwordState.step : "password";

  return (
    <div className="admin-auth-card" data-login-step={step}>
      <p className="admin-wordmark">
        ASTITVA <span className="admin-muted font-sans text-small font-normal">Console</span>
      </p>
      {step === "password" ? (
        <>
          <h1 className="admin-page-title mt-4">Staff sign-in</h1>
          <p className="admin-muted mt-1">For house staff only. Every sign-in is recorded.</p>
          <form action={passwordAction} className="mt-6 grid gap-4" aria-label="Staff sign-in">
            <Field label="Work email" error={errorsFor(passwordState, "email")}>
              <Input name="email" type="email" autoComplete="username" required spellCheck={false} />
            </Field>
            <Field label="Password" error={errorsFor(passwordState, "password")}>
              <Input name="password" type="password" autoComplete="current-password" required />
            </Field>
            {passwordState.status === "error" && passwordState.message ? <AdminAlert tone="error">{passwordState.message}</AdminAlert> : null}
            <Button type="submit" block pending={passwordPending} pendingLabel="Checking…">
              Continue
            </Button>
          </form>
        </>
      ) : step === "totp" ? (
        <TotpStep />
      ) : (
        <EnrollStep enrollment={passwordState.enrollment} />
      )}
    </div>
  );
}

function TotpStep() {
  const [state, action, pending] = useActionState(staffTotpAction, IDLE);
  return (
    <>
      <h1 className="admin-page-title mt-4">Authenticator code</h1>
      <p className="admin-muted mt-1">Enter the 6-digit code from your authenticator app, or one of your recovery codes.</p>
      <form action={action} className="mt-6 grid gap-4" aria-label="Two-factor verification">
        <Field label="Code" error={errorsFor(state, "code")}>
          <Input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={11}
            spellCheck={false}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- the step exists only to take this code
            autoFocus
          />
        </Field>
        {state.status === "error" && state.message ? <AdminAlert tone="error">{state.message}</AdminAlert> : null}
        <Button type="submit" block pending={pending} pendingLabel="Verifying…">
          Sign in
        </Button>
      </form>
    </>
  );
}

function EnrollStep({ enrollment }: { enrollment: FormState["enrollment"] }) {
  const [state, action, pending] = useActionState(staffConfirmEnrollmentAction, IDLE);
  const current = state.enrollment ?? enrollment;
  return (
    <>
      <h1 className="admin-page-title mt-4">Set up two-factor sign-in</h1>
      <p className="mt-1">
        Staff accounts need an authenticator app (RFC 6238 TOTP). Scan the code, or type the secret into the app, then enter the
        6-digit code it shows.
      </p>
      {current ? (
        <div className="mt-5 grid gap-4">
          <div
            className="admin-qr"
            role="img"
            aria-label="QR code for your authenticator app"
            // The SVG is generated on the server by the identity module from the otpauth URI.
            dangerouslySetInnerHTML={{ __html: current.qrSvg }}
          />
          <div>
            <p className="field-label">Secret for manual entry</p>
            <code className="admin-secret" data-totp-secret={current.secretBase32}>
              {current.secretBase32}
            </code>
            <p className="field-hint">Account: ASTITVA staff · Type: time-based · 6 digits · 30 seconds</p>
          </div>
        </div>
      ) : (
        <AdminAlert tone="error">The enrolment details are missing. Start again from the sign-in page.</AdminAlert>
      )}
      <form action={action} className="mt-6 grid gap-4" aria-label="Confirm authenticator">
        <Field label="Code from your app" error={errorsFor(state, "code")}>
          <Input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
        </Field>
        {state.status === "error" && state.message ? <AdminAlert tone="error">{state.message}</AdminAlert> : null}
        <Button type="submit" block pending={pending} pendingLabel="Confirming…">
          Confirm and sign in
        </Button>
      </form>
    </>
  );
}
