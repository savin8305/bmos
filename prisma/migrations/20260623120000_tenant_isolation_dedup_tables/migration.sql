-- Phase 19 (Stage 2c): per-tenant isolation for the cron/dedup tables that were
-- still shared system-wide (Notification, Prediction, PredictionAccuracy,
-- AnalyticsSnapshot). Additive + reversible: add a nullable businessId, backfill
-- legacy rows to the primary (oldest) business, then swap each global UNIQUE key
-- for a per-tenant composite UNIQUE so dedup keys are unique PER business.

-- 1 · Add the scoping column.
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "Prediction" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "PredictionAccuracy" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "AnalyticsSnapshot" ADD COLUMN IF NOT EXISTS "businessId" TEXT;

-- 2 · Backfill every legacy row to the primary (oldest) business.
UPDATE "Notification" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "Prediction" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "PredictionAccuracy" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "AnalyticsSnapshot" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;

-- 3 · Drop the old global UNIQUE indexes.
DROP INDEX IF EXISTS "Notification_key_key";
DROP INDEX IF EXISTS "Prediction_key_key";
DROP INDEX IF EXISTS "PredictionAccuracy_predictionType_key";
DROP INDEX IF EXISTS "AnalyticsSnapshot_date_key";

-- 4 · Create the per-tenant composite UNIQUE indexes.
CREATE UNIQUE INDEX IF NOT EXISTS "Notification_businessId_key_key" ON "Notification"("businessId", "key");
CREATE UNIQUE INDEX IF NOT EXISTS "Prediction_businessId_key_key" ON "Prediction"("businessId", "key");
CREATE UNIQUE INDEX IF NOT EXISTS "PredictionAccuracy_businessId_predictionType_key" ON "PredictionAccuracy"("businessId", "predictionType");
CREATE UNIQUE INDEX IF NOT EXISTS "AnalyticsSnapshot_businessId_date_key" ON "AnalyticsSnapshot"("businessId", "date");

-- 5 · Scoping indexes for fast per-tenant reads.
CREATE INDEX IF NOT EXISTS "Notification_businessId_idx" ON "Notification"("businessId");
CREATE INDEX IF NOT EXISTS "Prediction_businessId_idx" ON "Prediction"("businessId");
CREATE INDEX IF NOT EXISTS "PredictionAccuracy_businessId_idx" ON "PredictionAccuracy"("businessId");
CREATE INDEX IF NOT EXISTS "AnalyticsSnapshot_businessId_idx" ON "AnalyticsSnapshot"("businessId");
