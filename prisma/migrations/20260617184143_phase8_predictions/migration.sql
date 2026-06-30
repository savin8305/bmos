-- CreateTable
CREATE TABLE "Prediction" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "confidence" INTEGER NOT NULL DEFAULT 0,
    "probability" INTEGER,
    "horizonDays" INTEGER NOT NULL DEFAULT 30,
    "status" TEXT NOT NULL DEFAULT 'active',
    "wasCorrect" BOOLEAN,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Prediction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PredictionAccuracy" (
    "id" TEXT NOT NULL,
    "predictionType" TEXT NOT NULL,
    "totalMade" INTEGER NOT NULL DEFAULT 0,
    "correct" INTEGER NOT NULL DEFAULT 0,
    "wrong" INTEGER NOT NULL DEFAULT 0,
    "accuracyRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastUpdated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PredictionAccuracy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Prediction_key_key" ON "Prediction"("key");

-- CreateIndex
CREATE INDEX "Prediction_type_status_idx" ON "Prediction"("type", "status");

-- CreateIndex
CREATE INDEX "Prediction_status_confidence_idx" ON "Prediction"("status", "confidence");

-- CreateIndex
CREATE UNIQUE INDEX "PredictionAccuracy_predictionType_key" ON "PredictionAccuracy"("predictionType");
