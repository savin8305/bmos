-- Phase 19 (Stage 2d): per-tenant isolation for the config/settings singletons
-- that were still shared system-wide (ApprovalSettings, BusinessProfile,
-- AgentConfig, CallPlatformConfig). Additive + reversible: add a nullable
-- businessId, backfill legacy rows to the primary (oldest) business, then swap
-- each global UNIQUE key for a per-tenant composite UNIQUE so every business
-- gets its own settings / agent toggles / industry module / call-platform creds.

-- 1 · Add the scoping column.
ALTER TABLE "ApprovalSettings" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "AgentConfig" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "CallPlatformConfig" ADD COLUMN IF NOT EXISTS "businessId" TEXT;

-- 2 · Backfill every legacy row to the primary (oldest) business.
UPDATE "ApprovalSettings" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "BusinessProfile" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "AgentConfig" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "CallPlatformConfig" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;

-- 3 · Drop the old global UNIQUE indexes.
DROP INDEX IF EXISTS "ApprovalSettings_scope_key";
DROP INDEX IF EXISTS "BusinessProfile_scope_key";
DROP INDEX IF EXISTS "AgentConfig_agentId_key";
DROP INDEX IF EXISTS "CallPlatformConfig_platform_key";

-- 4 · Create the per-tenant composite UNIQUE indexes.
CREATE UNIQUE INDEX IF NOT EXISTS "ApprovalSettings_businessId_scope_key" ON "ApprovalSettings"("businessId", "scope");
CREATE UNIQUE INDEX IF NOT EXISTS "BusinessProfile_businessId_scope_key" ON "BusinessProfile"("businessId", "scope");
CREATE UNIQUE INDEX IF NOT EXISTS "AgentConfig_businessId_agentId_key" ON "AgentConfig"("businessId", "agentId");
CREATE UNIQUE INDEX IF NOT EXISTS "CallPlatformConfig_businessId_platform_key" ON "CallPlatformConfig"("businessId", "platform");

-- 5 · Scoping indexes for fast per-tenant reads.
CREATE INDEX IF NOT EXISTS "ApprovalSettings_businessId_idx" ON "ApprovalSettings"("businessId");
CREATE INDEX IF NOT EXISTS "BusinessProfile_businessId_idx" ON "BusinessProfile"("businessId");
CREATE INDEX IF NOT EXISTS "AgentConfig_businessId_idx" ON "AgentConfig"("businessId");
CREATE INDEX IF NOT EXISTS "CallPlatformConfig_businessId_idx" ON "CallPlatformConfig"("businessId");
