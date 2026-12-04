import { adminSignOutAction } from "@/server/actions/admin";

/** Ends the staff session (revoked server-side) and returns to /admin/login. */
export function SignOutButton() {
  return (
    <form action={adminSignOutAction}>
      <button type="submit" className="btn btn-secondary">
        Sign out
      </button>
    </form>
  );
}
