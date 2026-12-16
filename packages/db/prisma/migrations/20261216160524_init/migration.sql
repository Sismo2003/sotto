-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('OWNER', 'OPERATOR', 'VIEWER');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('PAIRING', 'CONNECTED', 'RECONNECTING', 'LOGGED_OUT', 'RESTRICTED', 'PAUSED', 'DISCONNECTED');

-- CreateEnum
CREATE TYPE "SpaceKind" AS ENUM ('GROUP', 'DIRECT');

-- CreateEnum
CREATE TYPE "SpaceStatus" AS ENUM ('PENDING', 'ACTIVE', 'PAUSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SpaceRole" AS ENUM ('OWNER', 'OPERATOR', 'MEMBER');

-- CreateEnum
CREATE TYPE "MessageTrigger" AS ENUM ('AMBIENT', 'EXPLICIT', 'OBSERVED');

-- CreateEnum
CREATE TYPE "MessageKind" AS ENUM ('TEXT', 'IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'LOCATION', 'REACTION', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NoteTier" AS ENUM ('EPISODIC', 'CURATED');

-- CreateEnum
CREATE TYPE "NoteTrust" AS ENUM ('UNVERIFIED', 'TRUSTED');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('RUNNING', 'DONE', 'FAILED', 'BUDGET_EXCEEDED');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'DONE', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "AdminUser" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'OPERATOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMP(3),

    CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "defaultPlaybookId" TEXT,
    "channel" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "gatewayUrl" TEXT,
    "capabilities" JSONB NOT NULL DEFAULT '{}',
    "selfRef" TEXT,
    "status" "AccountStatus" NOT NULL DEFAULT 'PAIRING',
    "statusReason" TEXT,
    "statusSince" TIMESTAMP(3),
    "linkedAt" TIMESTAMP(3),
    "relinkCount24h" INTEGER NOT NULL DEFAULT 0,
    "clientVersion" TEXT,
    "dailySendCap" INTEGER,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Space" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "compactions" INTEGER NOT NULL DEFAULT 0,
    "lastCompactedAt" TIMESTAMP(3),
    "externalRef" TEXT NOT NULL,
    "kind" "SpaceKind" NOT NULL,
    "title" TEXT NOT NULL,
    "status" "SpaceStatus" NOT NULL DEFAULT 'PENDING',
    "playbookId" TEXT,
    "overrides" JSONB NOT NULL DEFAULT '{}',
    "outputSpaceId" TEXT,
    "summary" TEXT NOT NULL DEFAULT '',
    "timezone" TEXT NOT NULL DEFAULT 'America/Mexico_City',
    "locale" TEXT NOT NULL DEFAULT 'es',
    "dailyBudgetUsd" DECIMAL(10,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Space_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Participant" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "externalRef" TEXT NOT NULL,
    "phone" TEXT,
    "isBot" BOOLEAN NOT NULL DEFAULT false,
    "displayName" TEXT NOT NULL,
    "role" "SpaceRole" NOT NULL DEFAULT 'MEMBER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Participant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "externalRef" TEXT NOT NULL,
    "senderRef" TEXT NOT NULL,
    "senderName" TEXT NOT NULL,
    "fromBot" BOOLEAN NOT NULL DEFAULT false,
    "trigger" "MessageTrigger" NOT NULL DEFAULT 'AMBIENT',
    "kind" "MessageKind" NOT NULL,
    "text" TEXT,
    "quotedRef" TEXT,
    "mentionsBot" BOOLEAN NOT NULL DEFAULT false,
    "quotedFromBot" BOOLEAN NOT NULL DEFAULT false,
    "seq" BIGSERIAL NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assetId" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL,
    "turnId" TEXT,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Note" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT,
    "value" JSONB NOT NULL,
    "text" TEXT NOT NULL,
    "embedding" vector,
    "source" TEXT NOT NULL,
    "messageId" TEXT,
    "tier" "NoteTier" NOT NULL DEFAULT 'EPISODIC',
    "trust" "NoteTrust" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceSenderRef" TEXT,
    "sourceRole" "SpaceRole",
    "confirmedByRef" TEXT,
    "supersededById" TEXT,
    -- Edited by hand: Prisma cannot express generated columns. Postgres keeps it in sync with "text".
    "search" tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, "text")) STORED,
    "forgottenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForgetTombstone" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "sourceKind" TEXT NOT NULL,
    "sourceRef" TEXT NOT NULL,
    "reason" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ForgetTombstone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Asset" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "durationMs" INTEGER,
    "description" TEXT,
    "tags" TEXT[],
    "embedding" vector,
    "parentId" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Run" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "turnId" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'agent',
    "requesterRef" TEXT,
    "model" TEXT NOT NULL,
    "fallbackFrom" TEXT,
    "compacted" BOOLEAN NOT NULL DEFAULT false,
    "status" "RunStatus" NOT NULL DEFAULT 'RUNNING',
    "steps" JSONB NOT NULL DEFAULT '[]',
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "cachedTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "error" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "Run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "plugin" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "result" JSONB,
    "runAt" TIMESTAMP(3),
    "cron" TEXT,
    "queueJobId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Delivery" (
    "id" TEXT NOT NULL,
    "sourceSpaceId" TEXT NOT NULL,
    "targetSpaceId" TEXT NOT NULL,
    "runId" TEXT,
    "jobId" TEXT,
    "content" JSONB NOT NULL,
    "sentAt" TIMESTAMP(3),
    "failedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "spaceId" TEXT,
    "runId" TEXT,
    "actorKind" TEXT NOT NULL,
    "actorRef" TEXT,
    "action" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "code" TEXT,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Playbook" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "yaml" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Playbook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PluginConfig" (
    "pluginId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PluginConfig_pkey" PRIMARY KEY ("pluginId")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_email_key" ON "AdminUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Account_selfRef_key" ON "Account"("selfRef");

-- CreateIndex
CREATE UNIQUE INDEX "Space_accountId_externalRef_key" ON "Space"("accountId", "externalRef");

-- CreateIndex
CREATE UNIQUE INDEX "Participant_spaceId_externalRef_key" ON "Participant"("spaceId", "externalRef");

-- CreateIndex
CREATE INDEX "Message_spaceId_turnId_seq_idx" ON "Message"("spaceId", "turnId", "seq");

-- CreateIndex
CREATE INDEX "Message_spaceId_sentAt_idx" ON "Message"("spaceId", "sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "Message_spaceId_externalRef_key" ON "Message"("spaceId", "externalRef");

-- CreateIndex
CREATE INDEX "Note_spaceId_kind_idx" ON "Note"("spaceId", "kind");

-- CreateIndex
CREATE INDEX "Note_spaceId_tier_trust_idx" ON "Note"("spaceId", "tier", "trust");

-- CreateIndex
CREATE INDEX "Note_search_idx" ON "Note" USING GIN ("search");

-- CreateIndex
CREATE INDEX "ForgetTombstone_spaceId_sourceKind_sourceRef_idx" ON "ForgetTombstone"("spaceId", "sourceKind", "sourceRef");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_storageKey_key" ON "Asset"("storageKey");

-- CreateIndex
CREATE INDEX "Asset_spaceId_createdAt_idx" ON "Asset"("spaceId", "createdAt");

-- CreateIndex
CREATE INDEX "Run_spaceId_startedAt_idx" ON "Run"("spaceId", "startedAt");

-- CreateIndex
CREATE INDEX "Job_spaceId_status_idx" ON "Job"("spaceId", "status");

-- CreateIndex
CREATE INDEX "Delivery_sourceSpaceId_createdAt_idx" ON "Delivery"("sourceSpaceId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_spaceId_at_idx" ON "AuditEvent"("spaceId", "at");

-- CreateIndex
CREATE INDEX "AuditEvent_runId_idx" ON "AuditEvent"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "Playbook_slug_key" ON "Playbook"("slug");

-- AddForeignKey
ALTER TABLE "Space" ADD CONSTRAINT "Space_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Space" ADD CONSTRAINT "Space_playbookId_fkey" FOREIGN KEY ("playbookId") REFERENCES "Playbook"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Space" ADD CONSTRAINT "Space_outputSpaceId_fkey" FOREIGN KEY ("outputSpaceId") REFERENCES "Space"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participant" ADD CONSTRAINT "Participant_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForgetTombstone" ADD CONSTRAINT "ForgetTombstone_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Run" ADD CONSTRAINT "Run_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_sourceSpaceId_fkey" FOREIGN KEY ("sourceSpaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;
