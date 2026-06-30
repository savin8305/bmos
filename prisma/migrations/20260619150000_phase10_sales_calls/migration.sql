-- AlterTable
ALTER TABLE "Commitment" ADD COLUMN "salesCallId" TEXT;

-- CreateTable
CREATE TABLE "SalesCall" (
    "id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "externalId" TEXT,
    "direction" TEXT NOT NULL DEFAULT 'outbound',
    "salesRepId" TEXT,
    "salesRepName" TEXT,
    "clientPhone" TEXT,
    "clientId" TEXT,
    "clientName" TEXT,
    "duration" INTEGER,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "recordingUrl" TEXT,
    "recordingLocal" TEXT,
    "transcriptRaw" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "processingError" TEXT,
    "summary" TEXT,
    "sentiment" TEXT,
    "sentimentScore" INTEGER,
    "outcome" TEXT,
    "keyTopics" JSONB,
    "objections" JSONB,
    "clientCommitments" JSONB,
    "followUpDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "SalesCall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesRepProfile" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "totalCalls" INTEGER NOT NULL DEFAULT 0,
    "totalCallDuration" INTEGER NOT NULL DEFAULT 0,
    "avgCallDuration" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commitmentsMade" INTEGER NOT NULL DEFAULT 0,
    "commitmentsFulfilled" INTEGER NOT NULL DEFAULT 0,
    "commitmentMissRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgFollowUpDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dealsWon" INTEGER NOT NULL DEFAULT 0,
    "dealsLost" INTEGER NOT NULL DEFAULT 0,
    "winRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgDealDuration" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sentimentTrend" JSONB,
    "bestCallHours" JSONB,
    "commonObjections" JSONB,
    "coachingInsights" JSONB,
    "lastAnalyzed" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalesRepProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealTimeline" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "events" JSONB NOT NULL,
    "dealStatus" TEXT NOT NULL DEFAULT 'active',
    "lastContact" TIMESTAMP(3),
    "daysSinceContact" INTEGER,
    "sentimentJourney" JSONB,
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealTimeline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CallPlatformConfig" (
    "id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "apiKey" TEXT,
    "apiSecret" TEXT,
    "webhookUrl" TEXT,
    "metadata" JSONB,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CallPlatformConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Commitment_salesCallId_idx" ON "Commitment"("salesCallId");
CREATE INDEX "SalesCall_platform_idx" ON "SalesCall"("platform");
CREATE INDEX "SalesCall_clientId_idx" ON "SalesCall"("clientId");
CREATE INDEX "SalesCall_salesRepId_idx" ON "SalesCall"("salesRepId");
CREATE INDEX "SalesCall_startedAt_idx" ON "SalesCall"("startedAt");
CREATE UNIQUE INDEX "SalesRepProfile_personId_key" ON "SalesRepProfile"("personId");
CREATE UNIQUE INDEX "DealTimeline_clientId_key" ON "DealTimeline"("clientId");
CREATE UNIQUE INDEX "CallPlatformConfig_platform_key" ON "CallPlatformConfig"("platform");

-- AddForeignKey
ALTER TABLE "Commitment" ADD CONSTRAINT "Commitment_salesCallId_fkey" FOREIGN KEY ("salesCallId") REFERENCES "SalesCall"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SalesRepProfile" ADD CONSTRAINT "SalesRepProfile_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
