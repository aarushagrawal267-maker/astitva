-- Hand-written (§8.1, §8.17): emails are citext. citext is a trusted extension (PG 13+).
CREATE EXTENSION IF NOT EXISTS citext;

-- CreateEnum
CREATE TYPE "UserKind" AS ENUM ('CUSTOMER', 'STAFF');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'LOCKED', 'ANONYMISED');

-- CreateEnum
CREATE TYPE "SessionKind" AS ENUM ('CUSTOMER', 'STAFF');

-- CreateEnum
CREATE TYPE "AuthTokenPurpose" AS ENUM ('EMAIL_VERIFY', 'PASSWORD_RESET', 'MAGIC_LINK', 'ORDER_ACCESS', 'CHECKOUT_CODE', 'GIFT_JOURNAL', 'WISHLIST_SHARE');

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('OWNER', 'ADMIN', 'OPERATIONS', 'FINANCE', 'CATALOGUE', 'CONTENT', 'SUPPORT');

-- CreateEnum
CREATE TYPE "TwoFactorType" AS ENUM ('TOTP');

-- CreateEnum
CREATE TYPE "LegalDocumentKind" AS ENUM ('TERMS', 'TERMS_OF_SALE', 'PRIVACY', 'COOKIES', 'SHIPPING_POLICY', 'RETURNS_AND_CANCELLATIONS', 'GRIEVANCE', 'ACCESSIBILITY', 'MAKER_CHARTER', 'ARTISAN_AGREEMENT_TEMPLATE', 'QUOTE_TERMS');

-- CreateEnum
CREATE TYPE "ConsentPurpose" AS ENUM ('TERMS', 'TERMS_OF_SALE', 'PRIVACY_NOTICE', 'MARKETING_EMAIL', 'ANALYTICS', 'ENQUIRY_PROCESSING');

-- CreateEnum
CREATE TYPE "ConsentSource" AS ENUM ('REGISTER', 'CHECKOUT', 'COOKIE_BANNER', 'PREFERENCES', 'ENQUIRY_FORM', 'NEWSLETTER');

-- CreateEnum
CREATE TYPE "DataRequestType" AS ENUM ('EXPORT', 'DELETE', 'CORRECT');

-- CreateEnum
CREATE TYPE "DataRequestStatus" AS ENUM ('RECEIVED', 'VERIFYING', 'IN_PROGRESS', 'COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AuditActorType" AS ENUM ('ANONYMOUS', 'CUSTOMER', 'STAFF', 'SYSTEM', 'WEBHOOK');

-- CreateEnum
CREATE TYPE "ApprovalRequestKind" AS ENUM ('CERTIFICATE_REVOKE', 'CERTIFICATE_REISSUE', 'CERTIFICATE_CORRECT', 'CERTIFICATE_LEGACY_ISSUE', 'STAFF_ROLE_CHANGE', 'ARTISAN_BANK_CHANGE', 'ARTISAN_ACTIVATION', 'SETTING_CHANGE');

-- CreateEnum
CREATE TYPE "ApprovalRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OutboxEventStatus" AS ENUM ('PENDING', 'PROCESSING', 'DONE', 'FAILED', 'DEAD');

-- CreateEnum
CREATE TYPE "MediaBucket" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateEnum
CREATE TYPE "MediaAssetKind" AS ENUM ('IMAGE', 'VIDEO', 'DOCUMENT', 'MODEL_GLB', 'MODEL_USDZ', 'HDR_ENVIRONMENT', 'SPIN_FRAME', 'MODEL_SOURCE');

-- CreateEnum
CREATE TYPE "MediaRenditionKind" AS ENUM ('ORIGINAL', 'OPTIMISED', 'MOBILE', 'LITE', 'LOW_DETAIL');

-- CreateEnum
CREATE TYPE "MediaAssetStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'REJECTED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "kind" "UserKind" NOT NULL,
    "email" CITEXT NOT NULL,
    "emailVerifiedAt" TIMESTAMPTZ(3),
    "passwordHash" TEXT,
    "name" TEXT,
    "phone" TEXT,
    "preferredCurrency" CHAR(3),
    "locale" TEXT NOT NULL DEFAULT 'en-IN',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMPTZ(3),
    "anonymisedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "kind" "SessionKind" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "lastSeenAt" TIMESTAMPTZ(3),
    "ipHash" TEXT,
    "userAgent" TEXT,
    "twoFactorAt" TIMESTAMPTZ(3),
    "stepUpAt" TIMESTAMPTZ(3),
    "orderAccessOrderId" UUID,
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthToken" (
    "id" UUID NOT NULL,
    "purpose" "AuthTokenPurpose" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" UUID,
    "email" CITEXT,
    "orderId" UUID,
    "orderItemId" UUID,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMPTZ(3),
    "consumedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMember" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "StaffRole" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "invitedById" UUID,
    "deactivatedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StaffMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TwoFactorCredential" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "TwoFactorType" NOT NULL DEFAULT 'TOTP',
    "secretEncrypted" TEXT NOT NULL,
    "confirmedAt" TIMESTAMPTZ(3),
    "lastUsedStep" INTEGER,
    "recoveryCodeHashes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TwoFactorCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalDocument" (
    "id" UUID NOT NULL,
    "kind" "LegalDocumentKind" NOT NULL,
    "version" INTEGER NOT NULL,
    "body" JSONB NOT NULL,
    "contentHash" TEXT NOT NULL,
    "effectiveAt" TIMESTAMPTZ(3),
    "publishedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LegalDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentRecord" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "subscriberId" UUID,
    "anonymousId" TEXT,
    "purpose" "ConsentPurpose" NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "legalDocumentId" UUID,
    "source" "ConsentSource" NOT NULL,
    "ipHash" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataRequest" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "email" CITEXT NOT NULL,
    "type" "DataRequestType" NOT NULL,
    "status" "DataRequestStatus" NOT NULL DEFAULT 'RECEIVED',
    "details" TEXT,
    "dueAt" TIMESTAMPTZ(3) NOT NULL,
    "handledById" UUID,
    "resultMediaId" UUID,
    "outcomeNote" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "DataRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorType" "AuditActorType" NOT NULL,
    "actorUserId" UUID,
    "actorRole" "StaffRole",
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "approverUserId" UUID,
    "ipHash" TEXT,
    "requestId" TEXT,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalRequest" (
    "id" UUID NOT NULL,
    "kind" "ApprovalRequestKind" NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "note" TEXT,
    "suspendNow" BOOLEAN NOT NULL DEFAULT false,
    "status" "ApprovalRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestedById" UUID NOT NULL,
    "decidedById" UUID,
    "decidedAt" TIMESTAMPTZ(3),
    "decisionNote" TEXT,
    "expiresAt" TIMESTAMPTZ(3),
    "effectiveAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ApprovalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutboxEvent" (
    "id" UUID NOT NULL,
    "aggregateType" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "OutboxEventStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextRunAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMPTZ(3),
    "lastError" TEXT,
    "processedAt" TIMESTAMPTZ(3),
    "dedupeKey" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" UUID NOT NULL,
    "bucket" "MediaBucket" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "bytes" BIGINT,
    "sha256" TEXT,
    "alt" TEXT,
    "credit" TEXT,
    "focalX" DECIMAL(5,4),
    "focalY" DECIMAL(5,4),
    "blurHash" TEXT,
    "dominantColor" CHAR(7),
    "cropRects" JSONB,
    "textSafeZone" JSONB,
    "protectedRect" JSONB,
    "contrastReport" JSONB,
    "headerTone" JSONB,
    "isRepresentative" BOOLEAN NOT NULL DEFAULT false,
    "isStock" BOOLEAN NOT NULL DEFAULT false,
    "depictsArtisanConsentId" UUID,
    "ownerType" TEXT,
    "ownerId" UUID,
    "kind" "MediaAssetKind" NOT NULL,
    "renditionOfId" UUID,
    "renditionKind" "MediaRenditionKind" NOT NULL DEFAULT 'ORIGINAL',
    "techMeta" JSONB,
    "status" "MediaAssetStatus" NOT NULL DEFAULT 'PENDING',
    "rejectReason" TEXT,
    "uploadedById" UUID,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuthToken_tokenHash_key" ON "AuthToken"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthToken_purpose_expiresAt_idx" ON "AuthToken"("purpose", "expiresAt");

-- CreateIndex
CREATE INDEX "AuthToken_userId_idx" ON "AuthToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffMember_userId_key" ON "StaffMember"("userId");

-- CreateIndex
CREATE INDEX "StaffMember_role_active_idx" ON "StaffMember"("role", "active");

-- CreateIndex
CREATE INDEX "StaffMember_invitedById_idx" ON "StaffMember"("invitedById");

-- CreateIndex
CREATE UNIQUE INDEX "TwoFactorCredential_userId_type_key" ON "TwoFactorCredential"("userId", "type");

-- CreateIndex
CREATE INDEX "LegalDocument_publishedById_idx" ON "LegalDocument"("publishedById");

-- CreateIndex
CREATE UNIQUE INDEX "LegalDocument_kind_version_key" ON "LegalDocument"("kind", "version");

-- CreateIndex
CREATE INDEX "ConsentRecord_userId_purpose_createdAt_idx" ON "ConsentRecord"("userId", "purpose", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ConsentRecord_subscriberId_purpose_createdAt_idx" ON "ConsentRecord"("subscriberId", "purpose", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ConsentRecord_anonymousId_purpose_createdAt_idx" ON "ConsentRecord"("anonymousId", "purpose", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ConsentRecord_legalDocumentId_idx" ON "ConsentRecord"("legalDocumentId");

-- CreateIndex
CREATE INDEX "DataRequest_status_dueAt_idx" ON "DataRequest"("status", "dueAt");

-- CreateIndex
CREATE INDEX "DataRequest_userId_idx" ON "DataRequest"("userId");

-- CreateIndex
CREATE INDEX "DataRequest_handledById_idx" ON "DataRequest"("handledById");

-- CreateIndex
CREATE INDEX "DataRequest_resultMediaId_idx" ON "DataRequest"("resultMediaId");

-- CreateIndex
CREATE UNIQUE INDEX "Setting_key_key" ON "Setting"("key");

-- CreateIndex
CREATE INDEX "Setting_updatedById_idx" ON "Setting"("updatedById");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_occurredAt_idx" ON "AuditLog"("entityType", "entityId", "occurredAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorUserId_occurredAt_idx" ON "AuditLog"("actorUserId", "occurredAt");

-- CreateIndex
CREATE INDEX "AuditLog_approverUserId_idx" ON "AuditLog"("approverUserId");

-- CreateIndex
CREATE INDEX "AuditLog_action_occurredAt_idx" ON "AuditLog"("action", "occurredAt");

-- CreateIndex
CREATE INDEX "ApprovalRequest_status_kind_createdAt_idx" ON "ApprovalRequest"("status", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "ApprovalRequest_entityType_entityId_idx" ON "ApprovalRequest"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "ApprovalRequest_requestedById_idx" ON "ApprovalRequest"("requestedById");

-- CreateIndex
CREATE INDEX "ApprovalRequest_decidedById_idx" ON "ApprovalRequest"("decidedById");

-- CreateIndex
CREATE UNIQUE INDEX "OutboxEvent_dedupeKey_key" ON "OutboxEvent"("dedupeKey");

-- CreateIndex
CREATE INDEX "OutboxEvent_status_nextRunAt_idx" ON "OutboxEvent"("status", "nextRunAt");

-- CreateIndex
CREATE INDEX "OutboxEvent_aggregateType_aggregateId_idx" ON "OutboxEvent"("aggregateType", "aggregateId");

-- CreateIndex
CREATE UNIQUE INDEX "MediaAsset_storageKey_key" ON "MediaAsset"("storageKey");

-- CreateIndex
CREATE INDEX "MediaAsset_ownerType_ownerId_idx" ON "MediaAsset"("ownerType", "ownerId");

-- CreateIndex
CREATE INDEX "MediaAsset_renditionOfId_idx" ON "MediaAsset"("renditionOfId");

-- CreateIndex
CREATE INDEX "MediaAsset_uploadedById_idx" ON "MediaAsset"("uploadedById");

-- CreateIndex
CREATE INDEX "MediaAsset_sha256_idx" ON "MediaAsset"("sha256");

-- CreateIndex
CREATE INDEX "MediaAsset_status_createdAt_idx" ON "MediaAsset"("status", "createdAt");

-- CreateIndex
CREATE INDEX "MediaAsset_kind_status_idx" ON "MediaAsset"("kind", "status");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMember" ADD CONSTRAINT "StaffMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMember" ADD CONSTRAINT "StaffMember_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TwoFactorCredential" ADD CONSTRAINT "TwoFactorCredential_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalDocument" ADD CONSTRAINT "LegalDocument_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_legalDocumentId_fkey" FOREIGN KEY ("legalDocumentId") REFERENCES "LegalDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataRequest" ADD CONSTRAINT "DataRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataRequest" ADD CONSTRAINT "DataRequest_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataRequest" ADD CONSTRAINT "DataRequest_resultMediaId_fkey" FOREIGN KEY ("resultMediaId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setting" ADD CONSTRAINT "Setting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_approverUserId_fkey" FOREIGN KEY ("approverUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_renditionOfId_fkey" FOREIGN KEY ("renditionOfId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ═════════════════════════════════════════════════════════════════════════════
-- Hand-written SQL (§8.17): CHECK constraints, append-only and immutability
-- triggers. Prisma cannot express these; they are not visible in schema.prisma.
-- ═════════════════════════════════════════════════════════════════════════════

-- User ------------------------------------------------------------------------
ALTER TABLE "User"
  ADD CONSTRAINT "User_failedLoginCount_check" CHECK ("failedLoginCount" >= 0),
  ADD CONSTRAINT "User_preferredCurrency_check" CHECK ("preferredCurrency" IS NULL OR "preferredCurrency" ~ '^[A-Z]{3}$'),
  ADD CONSTRAINT "User_anonymised_check" CHECK (("status" = 'ANONYMISED') = ("anonymisedAt" IS NOT NULL));

-- Session (§8.3, §10.3) --------------------------------------------------------
-- A session without a user is a guest ORDER_ACCESS session scoped to one order;
-- a STAFF session always belongs to a user.
ALTER TABLE "Session"
  ADD CONSTRAINT "Session_subject_check" CHECK ("userId" IS NOT NULL OR "orderAccessOrderId" IS NOT NULL),
  ADD CONSTRAINT "Session_staff_user_check" CHECK ("kind" = 'CUSTOMER' OR ("userId" IS NOT NULL AND "orderAccessOrderId" IS NULL));

-- AuthToken (§8.3) -------------------------------------------------------------
ALTER TABLE "AuthToken"
  ADD CONSTRAINT "AuthToken_expiresAt_check" CHECK ("expiresAt" IS NOT NULL OR "purpose" IN ('GIFT_JOURNAL', 'WISHLIST_SHARE')),
  ADD CONSTRAINT "AuthToken_orderId_check" CHECK ("orderId" IS NULL OR "purpose" = 'ORDER_ACCESS'),
  ADD CONSTRAINT "AuthToken_orderItemId_check" CHECK ("orderItemId" IS NULL OR "purpose" = 'GIFT_JOURNAL'),
  ADD CONSTRAINT "AuthToken_giftJournal_check" CHECK ("purpose" <> 'GIFT_JOURNAL' OR "orderItemId" IS NOT NULL),
  ADD CONSTRAINT "AuthToken_wishlistShare_check" CHECK ("purpose" <> 'WISHLIST_SHARE' OR "userId" IS NOT NULL),
  ADD CONSTRAINT "AuthToken_attempts_check" CHECK ("attempts" >= 0);

-- StaffMember (§8.3) -----------------------------------------------------------
ALTER TABLE "StaffMember"
  ADD CONSTRAINT "StaffMember_deactivated_check" CHECK ("active" OR "deactivatedAt" IS NOT NULL);

-- TwoFactorCredential ----------------------------------------------------------
ALTER TABLE "TwoFactorCredential"
  ADD CONSTRAINT "TwoFactorCredential_lastUsedStep_check" CHECK ("lastUsedStep" IS NULL OR "lastUsedStep" >= 0);

-- LegalDocument (§8.1 "immutable once final") -----------------------------------
ALTER TABLE "LegalDocument"
  ADD CONSTRAINT "LegalDocument_version_check" CHECK ("version" >= 1);

CREATE FUNCTION "legal_document_immutable_once_published"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."publishedById" IS NOT NULL THEN
    RAISE EXCEPTION 'LegalDocument % (% v%) is published and immutable; publish a new version instead',
      OLD."id", OLD."kind", OLD."version"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "LegalDocument_immutable_once_published"
  BEFORE UPDATE OR DELETE ON "LegalDocument"
  FOR EACH ROW EXECUTE FUNCTION "legal_document_immutable_once_published"();

-- Append-only tables (§8.1): AuditLog, ConsentRecord ----------------------------
-- The production app role additionally has no UPDATE/DELETE grant (role grants are
-- applied by the deployment, §20); this trigger protects every role, including owners.
CREATE FUNCTION "reject_append_only_modification"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

CREATE TRIGGER "AuditLog_append_only"
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION "reject_append_only_modification"();
CREATE TRIGGER "AuditLog_append_only_truncate"
  BEFORE TRUNCATE ON "AuditLog"
  FOR EACH STATEMENT EXECUTE FUNCTION "reject_append_only_modification"();

CREATE TRIGGER "ConsentRecord_append_only"
  BEFORE UPDATE OR DELETE ON "ConsentRecord"
  FOR EACH ROW EXECUTE FUNCTION "reject_append_only_modification"();
CREATE TRIGGER "ConsentRecord_append_only_truncate"
  BEFORE TRUNCATE ON "ConsentRecord"
  FOR EACH STATEMENT EXECUTE FUNCTION "reject_append_only_modification"();

-- ConsentRecord (§8.3) ---------------------------------------------------------
ALTER TABLE "ConsentRecord"
  ADD CONSTRAINT "ConsentRecord_subject_check" CHECK ("userId" IS NOT NULL OR "subscriberId" IS NOT NULL OR "anonymousId" IS NOT NULL);

-- Setting (§8.14) --------------------------------------------------------------
ALTER TABLE "Setting"
  ADD CONSTRAINT "Setting_version_check" CHECK ("version" >= 1);

-- ApprovalRequest (§8.14, §10.8) -----------------------------------------------
ALTER TABLE "ApprovalRequest"
  -- maker ≠ checker, enforced by the database
  ADD CONSTRAINT "ApprovalRequest_distinct_checker_check" CHECK ("decidedById" IS NULL OR "decidedById" <> "requestedById"),
  ADD CONSTRAINT "ApprovalRequest_decided_check" CHECK ("status" NOT IN ('APPROVED', 'REJECTED') OR ("decidedById" IS NOT NULL AND "decidedAt" IS NOT NULL)),
  ADD CONSTRAINT "ApprovalRequest_suspendNow_kind_check" CHECK (NOT "suspendNow" OR "kind" = 'CERTIFICATE_REVOKE'),
  ADD CONSTRAINT "ApprovalRequest_expiresAt_check" CHECK ("suspendNow" = ("expiresAt" IS NULL)),
  ADD CONSTRAINT "ApprovalRequest_certificate_note_check" CHECK ("kind"::text NOT LIKE 'CERTIFICATE\_%' OR "note" IS NOT NULL);

-- OutboxEvent (§8.14) ----------------------------------------------------------
ALTER TABLE "OutboxEvent"
  ADD CONSTRAINT "OutboxEvent_attempts_check" CHECK ("attempts" >= 0);

-- MediaAsset (§8.5, §8.18) -----------------------------------------------------
ALTER TABLE "MediaAsset"
  ADD CONSTRAINT "MediaAsset_dimensions_check" CHECK (("width" IS NULL OR "width" > 0) AND ("height" IS NULL OR "height" > 0)),
  ADD CONSTRAINT "MediaAsset_bytes_check" CHECK ("bytes" IS NULL OR "bytes" >= 0),
  ADD CONSTRAINT "MediaAsset_focal_check" CHECK (("focalX" IS NULL OR "focalX" BETWEEN 0 AND 1) AND ("focalY" IS NULL OR "focalY" BETWEEN 0 AND 1)),
  ADD CONSTRAINT "MediaAsset_sha256_check" CHECK ("sha256" IS NULL OR "sha256" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "MediaAsset_dominantColor_check" CHECK ("dominantColor" IS NULL OR "dominantColor" ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT "MediaAsset_rejectReason_check" CHECK ("status" <> 'REJECTED' OR "rejectReason" IS NOT NULL),
  -- capture archives are always PRIVATE (§8.5 "Buckets by kind")
  ADD CONSTRAINT "MediaAsset_model_source_private_check" CHECK ("kind" <> 'MODEL_SOURCE' OR "bucket" = 'PRIVATE'),
  -- the ORIGINAL GLB as uploaded is kept PRIVATE; only job renditions are public
  ADD CONSTRAINT "MediaAsset_original_glb_private_check" CHECK ("kind" <> 'MODEL_GLB' OR "renditionKind" <> 'ORIGINAL' OR "bucket" = 'PRIVATE'),
  ADD CONSTRAINT "MediaAsset_rendition_self_check" CHECK ("renditionOfId" IS NULL OR "renditionOfId" <> "id");
