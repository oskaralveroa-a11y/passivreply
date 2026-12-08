-- PassivReply: invites, contacts, kill switch, match modes, webhook dedup.
-- New enum values are not used in this migration, so PostgreSQL can add them
-- inside the migration transaction.

CREATE TYPE "PlatformRole" AS ENUM ('NONE', 'PLATFORM_ADMIN');
CREATE TYPE "MatchMode" AS ENUM ('EXACT', 'WHOLE_WORD', 'CONTAINS');

ALTER TYPE "WorkspaceRole" ADD VALUE IF NOT EXISTS 'VIEWER';
ALTER TYPE "DmStatus" ADD VALUE IF NOT EXISTS 'UNKNOWN';
ALTER TYPE "DmStatus" ADD VALUE IF NOT EXISTS 'SKIPPED_OPTOUT';
ALTER TYPE "DmStatus" ADD VALUE IF NOT EXISTS 'SKIPPED_COOLDOWN';
ALTER TYPE "DmStatus" ADD VALUE IF NOT EXISTS 'SKIPPED_WINDOW';
ALTER TYPE "DmStatus" ADD VALUE IF NOT EXISTS 'SKIPPED_KILLSWITCH';
ALTER TYPE "DmStatus" ADD VALUE IF NOT EXISTS 'SKIPPED_TEST';

ALTER TABLE "User" ADD COLUMN "platformRole" "PlatformRole" NOT NULL DEFAULT 'NONE';

ALTER TABLE "Automation"
  ADD COLUMN "matchMode" "MatchMode",
  ADD COLUMN "cooldownMinutes" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "testMode" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "WebhookEvent" ADD COLUMN "dedupKey" TEXT;
CREATE UNIQUE INDEX "WebhookEvent_dedupKey_key" ON "WebhookEvent"("dedupKey");

CREATE TABLE "PlatformInvite" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "invitedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlatformInvite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlatformInvite_token_key" ON "PlatformInvite"("token");
CREATE INDEX "PlatformInvite_email_idx" ON "PlatformInvite"("email");
CREATE INDEX "PlatformInvite_invitedByUserId_idx" ON "PlatformInvite"("invitedByUserId");
ALTER TABLE "PlatformInvite" ADD CONSTRAINT "PlatformInvite_invitedByUserId_fkey"
  FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "instagramUserId" TEXT NOT NULL,
    "displayName" TEXT,
    "optedOutAt" TIMESTAMP(3),
    "blockedAt" TIMESTAMP(3),
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Contact_workspaceId_instagramUserId_key" ON "Contact"("workspaceId", "instagramUserId");
CREATE INDEX "Contact_workspaceId_idx" ON "Contact"("workspaceId");
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "KillSwitch" (
    "id" TEXT NOT NULL,
    "sendingDisabled" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedByUserId" TEXT,
    CONSTRAINT "KillSwitch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT,
    "targetId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_workspaceId_idx" ON "AuditLog"("workspaceId");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
CREATE INDEX "AuditLog_actorUserId_idx" ON "AuditLog"("actorUserId");

CREATE TABLE "DataDeletionRequest" (
    "id" TEXT NOT NULL,
    "confirmationCode" TEXT NOT NULL,
    "providerUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    CONSTRAINT "DataDeletionRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DataDeletionRequest_confirmationCode_key" ON "DataDeletionRequest"("confirmationCode");
CREATE INDEX "DataDeletionRequest_providerUserId_idx" ON "DataDeletionRequest"("providerUserId");

CREATE TABLE "DeliveryAttempt" (
    "id" TEXT NOT NULL,
    "dmLogId" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "outcome" TEXT NOT NULL,
    "httpStatus" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeliveryAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DeliveryAttempt_dmLogId_idx" ON "DeliveryAttempt"("dmLogId");
