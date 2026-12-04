// platform module: public API (§7.3 — Setting, AuditLog, ApprovalRequest, OutboxEvent,
// MediaAsset). Other modules import only from "@/server/modules/platform".
import "server-only";

// Audit (§8.14 AuditLog)
export {
  recordAudit,
  auditDiff,
  listAuditLog,
  REDACTED,
  type RecordAuditInput,
  type AuditEntryDto,
  type ListAuditLogInput,
} from "./audit";

// Outbox and job consumers (§7.2, §7.4)
export {
  enqueueEvent,
  registerConsumer,
  listConsumers,
  unregisterConsumers,
  dispatchPendingEvents,
  replayOutboxEvent,
  getOutboxEvent,
  listOutboxEvents,
  backoffSeconds,
  OUTBOX_MAX_ATTEMPTS,
  type EnqueueEventInput,
  type OutboxEventEnvelope,
  type ConsumerHandler,
  type RegisteredConsumer,
  type DispatchOptions,
  type DispatchResult,
  type OutboxEventDto,
} from "./outbox";

// Inngest job driver (§9.13), loaded lazily
export { inngestEnabled, createInngestHandlers, type InngestHandlers } from "./inngest-runtime";

// Settings (§7.13, §8.14 Setting, §15.9)
export {
  getSetting,
  setSetting,
  listSettings,
  defineSetting,
  getSettingDefinition,
  SETTINGS,
  type SettingKey,
  type SettingValue,
  type SettingDefinition,
  type SettingGroup,
  type SettingDto,
  type SettingListItem,
  type SetSettingOptions,
} from "./settings";

// Maker-checker (§8.14 ApprovalRequest, §10.8)
export {
  requestApproval,
  decideApproval,
  cancelApproval,
  clearApprovalPayload,
  expireStaleApprovals,
  getApprovalRequest,
  listApprovalRequests,
  APPROVAL_TTL_HOURS,
  BANK_CHANGE_HOLD_HOURS,
  type ApprovalKind,
  type ApprovalStatus,
  type ApprovalDecision,
  type ApprovalDecisionValue,
  type ApprovalRequestDto,
  type RequestApprovalInput,
  type DecideApprovalOptions,
  type ListApprovalRequestsInput,
} from "./approvals";

// Rate limiting (§9.1, §10.5)
export {
  rateLimit,
  enforceRateLimit,
  resetRateLimit,
  createMemoryRateLimiter,
  setRateLimiterForTesting,
  RATE_LIMITS,
  type RateLimitPolicy,
  type RateLimitResult,
  type RateLimiter,
} from "./rate-limit";

// Email adapter (§7.8)
export {
  sendEmail,
  listDevMail,
  setEmailAdapterForTesting,
  DEV_MAILBOX_DIR,
  type SendEmailInput,
  type SendEmailResult,
  type EmailStream,
  type EmailAdapter,
  type NormalisedEmail,
} from "./email";

// Media (owner: media agent; §7.7)
export * from "./media";
