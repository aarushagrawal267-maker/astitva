// identity module: public API (§7.3 — User, Session, AuthToken, StaffMember,
// TwoFactorCredential, ConsentRecord, DataRequest, LegalDocument). Other modules import only
// from "@/server/modules/identity". Authentication and RBAC per §10.
import "server-only";

// RBAC (§10.7): permissions, roles, matrix metadata (pure)
export {
  PERMISSIONS,
  PERMISSION_ROLES,
  ROLE_PERMISSIONS,
  PERMISSION_CONTROLS,
  CHECKER_PERMISSIONS,
  STAFF_ROLES,
  ROLE_LABELS,
  STEP_UP_MAX_AGE_SECONDS,
  isPermission,
  permissionsForRoles,
  permissionScope,
  type Permission,
  type StaffRole,
  type PermissionScope,
  type PermissionControls,
} from "./permissions";

// Guards
export {
  can,
  requirePermission,
  requireAnyPermission,
  authorize,
  recordAccessDenied,
  flushAccessDeniedAudits,
  requireStepUp,
  hasFreshStepUp,
  requireStaff,
  requireCustomer,
} from "./authorize";

// Request context
export { getRequestContext, getStaffContext, getGuestOrderAccess, surfaceForPath, clientIp, type Surface } from "./context";

// Cookies (Server Actions / Route Handlers set them after a successful command)
export {
  sessionCookieName,
  readSessionCookie,
  setSessionCookie,
  clearSessionCookie,
  setMagicLinkNonceCookie,
  readMagicLinkNonceCookie,
  clearMagicLinkNonceCookie,
  type CookieKind,
} from "./cookies";

// CSRF for cookie-authenticated Route Handlers (§10.6) and Turnstile (§17)
export { assertSameOrigin, isSameOriginRequest } from "./csrf";
export { verifyTurnstile, TURNSTILE_FIELD } from "./turnstile";

// Customer authentication (§10.2)
export {
  registerCustomer,
  resendVerificationEmail,
  verifyEmail,
  loginCustomer,
  logout,
  logoutEverywhere,
  requestPasswordReset,
  isPasswordResetTokenValid,
  resetPassword,
  requestMagicLink,
  consumeMagicLink,
  requestCheckoutCode,
  verifyCheckoutCode,
  issueOrderAccessToken,
  consumeOrderAccessToken,
  recordConsents,
  registerSchema,
  emailSchema,
  nameSchema,
  type RegisterInput,
} from "./customer-auth";
export { GENERIC_LOGIN_ERROR, normaliseEmail } from "./credentials";
export { PASSWORD_MESSAGES, checkPasswordShape, hashPassword, type PasswordProblem } from "./password";
export { type IssuedSession } from "./sessions";

// Revocable share tokens (GIFT_JOURNAL, WISHLIST_SHARE; §8.3) for commerce / account
export { issueRevocable as issueShareToken, resolveRevocable as resolveShareToken, revokeToken as revokeShareToken } from "./tokens";

// Staff authentication (§10.4)
export {
  loginStaff,
  enrollTotp,
  confirmTotp,
  completeStaffLogin,
  verifyStepUp,
  regenerateRecoveryCodes,
  GENERIC_CODE_ERROR,
  type TotpEnrollment,
  type StaffPasswordResult,
} from "./staff-auth";

// Staff management (§10.4, §10.8)
export {
  createStaffMember,
  assignRoles,
  decideStaffChange,
  deactivateStaffMember,
  resetStaffTwoFactor,
  listStaff,
  getCheckerCoverage,
  getStaffDirectory,
  bootstrapStaffMember,
  createStaffSchema,
  staffRoleSchema,
  type StaffMemberDto,
  type StaffChangePayload,
  type CheckerCoverage,
} from "./staff-admin";
