-- Phase 19 (Stage 2): per-tenant data isolation.
-- Additive only: nullable businessId column, backfill to the primary
-- (oldest) business, and a scoping index. No data loss; reversible by
-- dropping the columns. Person.email stays globally unique (Stage 2b).

ALTER TABLE "Commitment" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "KnowledgeNode" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "KnowledgeEdge" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "EmailThread" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "SlackMessage" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "IngestLog" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "PaymentHistory" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "AIOutput" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "ApprovalRequest" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "CalendarEvent" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "SalesCall" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "SalesRepProfile" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "DealTimeline" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "MaterialOrder" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "SiteUpdate" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "businessId" TEXT;
ALTER TABLE "DeliveryTrip" ADD COLUMN IF NOT EXISTS "businessId" TEXT;

-- Backfill every legacy row to the primary (oldest) business.
UPDATE "Commitment" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "Person" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "Client" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "Project" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "KnowledgeNode" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "KnowledgeEdge" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "EmailThread" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "SlackMessage" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "IngestLog" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "Invoice" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "PaymentHistory" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "AIOutput" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "ApprovalRequest" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "Meeting" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "CalendarEvent" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "SalesCall" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "SalesRepProfile" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "DealTimeline" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "MaterialOrder" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "SiteUpdate" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "Vehicle" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;
UPDATE "DeliveryTrip" SET "businessId" = (SELECT "id" FROM "Business" ORDER BY "createdAt" ASC LIMIT 1) WHERE "businessId" IS NULL;

CREATE INDEX IF NOT EXISTS "Commitment_businessId_idx" ON "Commitment"("businessId");
CREATE INDEX IF NOT EXISTS "Person_businessId_idx" ON "Person"("businessId");
CREATE INDEX IF NOT EXISTS "Client_businessId_idx" ON "Client"("businessId");
CREATE INDEX IF NOT EXISTS "Project_businessId_idx" ON "Project"("businessId");
CREATE INDEX IF NOT EXISTS "KnowledgeNode_businessId_idx" ON "KnowledgeNode"("businessId");
CREATE INDEX IF NOT EXISTS "KnowledgeEdge_businessId_idx" ON "KnowledgeEdge"("businessId");
CREATE INDEX IF NOT EXISTS "EmailThread_businessId_idx" ON "EmailThread"("businessId");
CREATE INDEX IF NOT EXISTS "SlackMessage_businessId_idx" ON "SlackMessage"("businessId");
CREATE INDEX IF NOT EXISTS "IngestLog_businessId_idx" ON "IngestLog"("businessId");
CREATE INDEX IF NOT EXISTS "Invoice_businessId_idx" ON "Invoice"("businessId");
CREATE INDEX IF NOT EXISTS "PaymentHistory_businessId_idx" ON "PaymentHistory"("businessId");
CREATE INDEX IF NOT EXISTS "AIOutput_businessId_idx" ON "AIOutput"("businessId");
CREATE INDEX IF NOT EXISTS "ApprovalRequest_businessId_idx" ON "ApprovalRequest"("businessId");
CREATE INDEX IF NOT EXISTS "Meeting_businessId_idx" ON "Meeting"("businessId");
CREATE INDEX IF NOT EXISTS "CalendarEvent_businessId_idx" ON "CalendarEvent"("businessId");
CREATE INDEX IF NOT EXISTS "SalesCall_businessId_idx" ON "SalesCall"("businessId");
CREATE INDEX IF NOT EXISTS "SalesRepProfile_businessId_idx" ON "SalesRepProfile"("businessId");
CREATE INDEX IF NOT EXISTS "DealTimeline_businessId_idx" ON "DealTimeline"("businessId");
CREATE INDEX IF NOT EXISTS "MaterialOrder_businessId_idx" ON "MaterialOrder"("businessId");
CREATE INDEX IF NOT EXISTS "SiteUpdate_businessId_idx" ON "SiteUpdate"("businessId");
CREATE INDEX IF NOT EXISTS "Vehicle_businessId_idx" ON "Vehicle"("businessId");
CREATE INDEX IF NOT EXISTS "DeliveryTrip_businessId_idx" ON "DeliveryTrip"("businessId");
