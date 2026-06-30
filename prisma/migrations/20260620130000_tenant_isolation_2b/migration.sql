-- Phase 19 (Stage 2b): per-tenant Integrations + audit trail.
-- Additive + a safe unique-key swap on Integration (type was globally unique, so
-- at most one row per type exists → backfilling to one business cannot collide).

ALTER TABLE "Integration" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "businessId" TEXT;

-- Backfill to the primary (oldest) business.
UPDATE "Integration" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "AuditLog" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;

-- Integration: global `type` unique → per-tenant `(businessId, type)` unique.
DROP INDEX IF EXISTS "Integration_type_key";
CREATE UNIQUE INDEX IF NOT EXISTS "Integration_businessId_type_key" ON "Integration"("businessId", "type");
CREATE INDEX IF NOT EXISTS "Integration_businessId_idx" ON "Integration"("businessId");

CREATE INDEX IF NOT EXISTS "AuditLog_businessId_idx" ON "AuditLog"("businessId");
