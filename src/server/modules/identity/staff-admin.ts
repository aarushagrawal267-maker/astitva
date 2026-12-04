import "server-only";
import { z } from "zod";
import { db } from "@/server/db/client";
import { AppError } from "@/server/core/errors";
import type { Actor, RequestContext } from "@/server/core/context";
import { systemActor } from "@/server/core/context";
import { withTransaction, type Tx } from "@/server/core/tx";
import { decideApproval, recordAudit, requestApproval, type ApprovalRequestDto } from "@/server/modules/platform";
import { POLICY } from "./config";
import { emailSchema, nameSchema } from "./customer-auth";
import { checkNewPassword, hashPassword, PASSWORD_MESSAGES } from "./password";
import { issueToken } from "./tokens";
import { revokeUserSessions } from "./sessions";
import { sendStaffInvitation } from "./emails";
import { requirePermission, requireStaff, requireStepUp } from "./authorize";
import { CHECKER_PERMISSIONS, PERMISSION_ROLES, STAFF_ROLES, type Permission, type StaffRole } from "./permissions";

// Staff management (§10.4, §10.7 staff.manage, §10.8 maker-checker for grants and role changes).
//
// - Creating a staff member grants a role, so it goes through an ApprovalRequest
//   (STAFF_ROLE_CHANGE, payload change CREATE): the member exists inactive until a second
//   person approves, then receives the invitation email.
// - Changing a role: ApprovalRequest (change ROLE). On approval the role changes and all of the
//   member's sessions are revoked at once (privilege change, §10.3).
// - Deactivation is immediate and needs no checker: sessions revoked, 2FA removed.
// - ADMIN can neither grant, change nor remove the OWNER role; nobody changes their own role
//   (§10.7 note 4). Every command requires staff.manage and a fresh step-up.

export const staffRoleSchema = z.enum(STAFF_ROLES);

const changePayloadSchema = z.discriminatedUnion("change", [
  z.strictObject({ change: z.literal("CREATE"), role: staffRoleSchema }),
  z.strictObject({ change: z.literal("ROLE"), fromRole: staffRoleSchema, toRole: staffRoleSchema }),
]);
export type StaffChangePayload = z.infer<typeof changePayloadSchema>;

type StaffActor = Extract<Actor, { kind: "staff" }>;

function guardOwnerRole(actor: StaffActor, roles: StaffRole[]): void {
  if (roles.includes("OWNER") && !actor.roles.includes("OWNER")) {
    throw new AppError("FORBIDDEN", "Only an Owner can grant, change or remove the Owner role.");
  }
}

function manage(ctx: RequestContext): StaffActor {
  requirePermission(ctx, "staff.manage");
  requireStepUp(ctx);
  return requireStaff(ctx);
}

export const createStaffSchema = z.strictObject({
  email: emailSchema,
  name: nameSchema,
  role: staffRoleSchema,
});

/**
 * Propose a new staff member (inactive until approved by a second staff.manage holder).
 */
export async function createStaffMember(
  ctx: RequestContext,
  raw: z.input<typeof createStaffSchema>,
): Promise<{ staffId: string; userId: string; approval: ApprovalRequestDto }> {
  const actor = manage(ctx);
  const input = createStaffSchema.parse(raw);
  guardOwnerRole(actor, [input.role]);
  return withTransaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email: input.email }, select: { id: true } });
    if (existing) {
      // Staff use separate User records (§10.4); an address already in use cannot be reused.
      throw new AppError("CONFLICT", "This email address already has an account. Staff need their own company address.", {
        fieldErrors: [{ field: "email", code: "TAKEN", message: "This email address is already in use." }],
      });
    }
    const user = await tx.user.create({ data: { kind: "STAFF", email: input.email, name: input.name }, select: { id: true } });
    const staff = await tx.staffMember.create({
      data: { userId: user.id, role: input.role, active: false, invitedById: actor.userId },
      select: { id: true },
    });
    await recordAudit(tx, {
      actor,
      action: "staff.create",
      entityType: "StaffMember",
      entityId: staff.id,
      after: { userId: user.id, role: input.role, active: false },
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
    const approval = await requestApproval(tx, actor, {
      kind: "STAFF_ROLE_CHANGE",
      entityType: "StaffMember",
      entityId: staff.id,
      payload: { change: "CREATE", role: input.role } satisfies StaffChangePayload,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
    return { staffId: staff.id, userId: user.id, approval };
  });
}

/**
 * Propose a role change for a staff member (§10.8). The contract name is plural for the
 * future per-person grants; a StaffMember holds exactly one role at launch.
 */
export async function assignRoles(
  ctx: RequestContext,
  input: { staffId: string; role: StaffRole; note?: string | null },
): Promise<ApprovalRequestDto> {
  const actor = manage(ctx);
  const role = staffRoleSchema.parse(input.role);
  return withTransaction(async (tx) => {
    const target = await tx.staffMember.findUnique({ where: { id: input.staffId } });
    if (!target) throw new AppError("NOT_FOUND", "Staff member not found.");
    if (target.userId === actor.userId) throw new AppError("FORBIDDEN", "You can't change your own role.");
    if (!target.active) throw new AppError("INVALID_STATE_TRANSITION", "This staff member is not active.");
    if (target.role === role) throw new AppError("CONFLICT", "This staff member already holds that role.");
    guardOwnerRole(actor, [target.role, role]);
    return requestApproval(tx, actor, {
      kind: "STAFF_ROLE_CHANGE",
      entityType: "StaffMember",
      entityId: target.id,
      payload: { change: "ROLE", fromRole: target.role, toRole: role } satisfies StaffChangePayload,
      note: input.note ?? null,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
  });
}

/**
 * The checker's decision on a STAFF_ROLE_CHANGE request. Approving applies the change in the
 * same transaction. The approvals inbox must route STAFF_ROLE_CHANGE requests here (not to the
 * generic platform decideApproval), so that the change is applied.
 */
export async function decideStaffChange(
  ctx: RequestContext,
  input: { approvalId: string; decision: "APPROVE" | "REJECT"; note?: string | null },
): Promise<ApprovalRequestDto> {
  const actor = manage(ctx);
  let invitation: { email: string; token: string } | null = null;
  const result = await withTransaction(async (tx) => {
    const pending = await tx.approvalRequest.findUnique({ where: { id: input.approvalId } });
    if (!pending || pending.kind !== "STAFF_ROLE_CHANGE") throw new AppError("NOT_FOUND", "Approval request not found.");
    const target = await tx.staffMember.findUnique({ where: { id: pending.entityId }, include: { user: true } });
    if (!target) throw new AppError("NOT_FOUND", "Staff member not found.");
    if (target.userId === actor.userId) throw new AppError("FORBIDDEN", "You can't decide a change to your own role.");
    const payload = changePayloadSchema.parse(pending.payload);
    guardOwnerRole(actor, payload.change === "CREATE" ? [payload.role] : [payload.fromRole, payload.toRole]);

    const decided = await decideApproval(
      tx,
      actor,
      input.approvalId,
      { decision: input.decision, note: input.note ?? null },
      { requestId: ctx.requestId, ipHash: ctx.ipHash },
    );
    if (decided.status !== "APPROVED") {
      if (payload.change === "CREATE") {
        await tx.staffMember.update({ where: { id: target.id }, data: { deactivatedAt: new Date() } });
      }
      return decided;
    }

    const now = new Date();
    if (payload.change === "CREATE") {
      if (target.active || target.deactivatedAt) throw new AppError("INVALID_STATE_TRANSITION", "This invitation is no longer open.");
      await tx.staffMember.update({ where: { id: target.id }, data: { active: true } });
      const { token } = await issueToken(tx, {
        purpose: "PASSWORD_RESET",
        userId: target.userId,
        email: target.user.email,
        ttlMs: POLICY.tokens.STAFF_INVITE,
      });
      invitation = { email: target.user.email, token };
      await recordAudit(tx, {
        actor,
        action: "staff.activate",
        entityType: "StaffMember",
        entityId: target.id,
        before: { active: false },
        after: { active: true, role: payload.role },
        approverUserId: actor.userId,
        reason: `approval ${decided.id} requested by ${decided.requestedById}`,
        requestId: ctx.requestId,
        ipHash: ctx.ipHash,
      });
    } else {
      if (!target.active) throw new AppError("INVALID_STATE_TRANSITION", "This staff member is no longer active.");
      if (target.role !== payload.fromRole) {
        throw new AppError("VERSION_CONFLICT", "This staff member's role changed after the request was made. File a new request.");
      }
      await tx.staffMember.update({ where: { id: target.id }, data: { role: payload.toRole } });
      // Privilege change: every session of the member ends at once (§10.3).
      await revokeUserSessions(tx, target.userId, { now });
      await recordAudit(tx, {
        actor,
        action: "staff.role_change",
        entityType: "StaffMember",
        entityId: target.id,
        before: { role: payload.fromRole },
        after: { role: payload.toRole },
        approverUserId: actor.userId,
        reason: `approval ${decided.id} requested by ${decided.requestedById}`,
        requestId: ctx.requestId,
        ipHash: ctx.ipHash,
      });
    }
    return decided;
  });
  const sent = invitation as { email: string; token: string } | null;
  if (sent) await sendStaffInvitation(sent.email, sent.token);
  return result;
}

/** Deactivate a staff member at once (§10.4 offboarding): sessions revoked, 2FA removed. */
export async function deactivateStaffMember(ctx: RequestContext, input: { staffId: string; reason: string }): Promise<void> {
  const actor = manage(ctx);
  const reason = z.string().trim().min(3, "Please give a reason.").max(500).parse(input.reason);
  await withTransaction(async (tx) => {
    const target = await tx.staffMember.findUnique({ where: { id: input.staffId } });
    if (!target) throw new AppError("NOT_FOUND", "Staff member not found.");
    if (target.userId === actor.userId) throw new AppError("FORBIDDEN", "You can't deactivate yourself.");
    guardOwnerRole(actor, [target.role]);
    if (!target.active) throw new AppError("INVALID_STATE_TRANSITION", "This staff member is already inactive.");
    const now = new Date();
    await tx.staffMember.update({ where: { id: target.id }, data: { active: false, deactivatedAt: now } });
    const revoked = await revokeUserSessions(tx, target.userId, { now });
    await tx.twoFactorCredential.deleteMany({ where: { userId: target.userId } });
    await tx.authToken.updateMany({
      where: { userId: target.userId, consumedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
    // Pending role requests about this member no longer make sense.
    await tx.approvalRequest.updateMany({
      where: { entityType: "StaffMember", entityId: target.id, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
    await recordAudit(tx, {
      actor,
      action: "staff.deactivate",
      entityType: "StaffMember",
      entityId: target.id,
      before: { active: true },
      after: { active: false, sessionsRevoked: revoked, twoFactorRemoved: true },
      reason,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
  });
}

/** Reset a member's authenticator (lost phone): they enrol again at next sign-in. */
export async function resetStaffTwoFactor(ctx: RequestContext, input: { staffId: string; reason: string }): Promise<void> {
  const actor = manage(ctx);
  const reason = z.string().trim().min(3, "Please give a reason.").max(500).parse(input.reason);
  await withTransaction(async (tx) => {
    const target = await tx.staffMember.findUnique({ where: { id: input.staffId } });
    if (!target) throw new AppError("NOT_FOUND", "Staff member not found.");
    if (target.userId === actor.userId) throw new AppError("FORBIDDEN", "You can't reset your own authenticator here.");
    guardOwnerRole(actor, [target.role]);
    await tx.twoFactorCredential.deleteMany({ where: { userId: target.userId } });
    await revokeUserSessions(tx, target.userId);
    await recordAudit(tx, {
      actor,
      action: "staff.2fa_reset",
      entityType: "StaffMember",
      entityId: target.id,
      reason,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
  });
}

// ── Queries ──────────────────────────────────────────────────────────────────

export type StaffMemberDto = {
  id: string;
  userId: string;
  email: string;
  name: string | null;
  role: StaffRole;
  active: boolean;
  invited: boolean;
  deactivatedAt: Date | null;
  twoFactorEnrolled: boolean;
  lastLoginAt: Date | null;
  pendingChange: { approvalId: string; payload: StaffChangePayload; requestedById: string; expiresAt: Date | null } | null;
  createdAt: Date;
  isDemo: false;
};

/** Staff list for the staff screen (§15.10) and the quarterly access review (§10.4). */
export async function listStaff(ctx: RequestContext): Promise<StaffMemberDto[]> {
  requirePermission(ctx, "staff.manage");
  const rows = await db.staffMember.findMany({
    orderBy: [{ active: "desc" }, { createdAt: "asc" }],
    include: { user: { include: { twoFactorCredentials: { select: { confirmedAt: true } } } } },
  });
  const userIds = rows.map((r) => r.userId);
  const [lastLogins, pending] = await Promise.all([
    db.session.groupBy({ by: ["userId"], where: { userId: { in: userIds }, kind: "STAFF", twoFactorAt: { not: null } }, _max: { twoFactorAt: true } }),
    db.approvalRequest.findMany({
      where: { kind: "STAFF_ROLE_CHANGE", status: "PENDING", entityId: { in: rows.map((r) => r.id) } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const lastLoginBy = new Map(lastLogins.map((l) => [l.userId, l._max.twoFactorAt]));
  const now = Date.now();
  return rows.map((r) => {
    const open = pending.find((p) => p.entityId === r.id && (!p.expiresAt || p.expiresAt.getTime() > now));
    const parsed = open ? changePayloadSchema.safeParse(open.payload) : null;
    return {
      id: r.id,
      userId: r.userId,
      email: r.user.email,
      name: r.user.name,
      role: r.role,
      active: r.active,
      invited: !r.active && !r.deactivatedAt,
      deactivatedAt: r.deactivatedAt,
      twoFactorEnrolled: r.user.twoFactorCredentials.some((c) => c.confirmedAt !== null),
      lastLoginAt: lastLoginBy.get(r.userId) ?? null,
      pendingChange:
        open && parsed?.success
          ? { approvalId: open.id, payload: parsed.data, requestedById: open.requestedById, expiresAt: open.expiresAt }
          : null,
      createdAt: r.createdAt,
      isDemo: false,
    };
  });
}

export type CheckerCoverage = { permission: Permission; holders: { staffId: string; name: string | null; role: StaffRole }[]; belowTwo: boolean };

/** Each checker permission with its current active holders; warns when fewer than two (§10.8). */
export async function getCheckerCoverage(ctx: RequestContext): Promise<CheckerCoverage[]> {
  requirePermission(ctx, "staff.manage");
  const active = await db.staffMember.findMany({ where: { active: true }, include: { user: { select: { name: true } } } });
  return CHECKER_PERMISSIONS.map((permission) => {
    const roles = PERMISSION_ROLES[permission];
    const holders = active.filter((s) => roles.includes(s.role)).map((s) => ({ staffId: s.id, name: s.user.name, role: s.role }));
    return { permission, holders, belowTwo: holders.length < 2 };
  });
}

/** Display names for audit and approval screens (staff ids → name/email). */
export async function getStaffDirectory(ctx: RequestContext, userIds: string[]): Promise<Record<string, { name: string | null; email: string; role: StaffRole | null }>> {
  requireStaff(ctx);
  const unique = [...new Set(userIds)].slice(0, 200);
  const users = await db.user.findMany({ where: { id: { in: unique } }, include: { staffMember: { select: { role: true } } } });
  return Object.fromEntries(users.map((u) => [u.id, { name: u.name, email: u.email, role: u.staffMember?.role ?? null }]));
}

// ── Bootstrap (seed / CLI only) ──────────────────────────────────────────────

/**
 * Create a staff member directly, without an actor or a checker. Only for the seed script and
 * the first-OWNER bootstrap CLI: refused outside local/test unless no active OWNER exists yet.
 * Audited as a system action. Returns ids; the member enrols TOTP at first login.
 */
export async function bootstrapStaffMember(input: {
  email: string;
  name: string;
  role: StaffRole;
  password: string;
  isSeed?: boolean;
}): Promise<{ userId: string; staffId: string }> {
  const email = emailSchema.parse(input.email);
  const role = staffRoleSchema.parse(input.role);
  const { appEnv } = await import("./config");
  const devLike = appEnv() === "local" || appEnv() === "test";
  const problem = await checkNewPassword(input.password, email);
  if (problem && !(devLike && problem === "BREACHED")) {
    throw new AppError("VALIDATION", PASSWORD_MESSAGES[problem], { fieldErrors: [{ field: "password", code: problem, message: PASSWORD_MESSAGES[problem] }] });
  }
  const passwordHash = await hashPassword(input.password);
  return withTransaction(async (tx: Tx) => {
    if (!devLike) {
      const owners = await tx.staffMember.count({ where: { role: "OWNER", active: true } });
      if (owners > 0) throw new AppError("FORBIDDEN", "Staff are added from the console once an Owner exists.");
      if (role !== "OWNER") throw new AppError("FORBIDDEN", "The first staff member must be an Owner.");
    }
    const user = await tx.user.upsert({
      where: { email },
      create: { kind: "STAFF", email, name: input.name, passwordHash, emailVerifiedAt: new Date() },
      update: {},
      select: { id: true, kind: true },
    });
    if (user.kind !== "STAFF") throw new AppError("CONFLICT", "This email belongs to a customer account.");
    const staff = await tx.staffMember.upsert({
      where: { userId: user.id },
      create: { userId: user.id, role, active: true },
      update: {},
      select: { id: true },
    });
    await recordAudit(tx, {
      actor: systemActor(input.isSeed ? "seed" : "bootstrap-staff", "seed"),
      action: "staff.bootstrap",
      entityType: "StaffMember",
      entityId: staff.id,
      after: { role, active: true },
    });
    return { userId: user.id, staffId: staff.id };
  });
}
