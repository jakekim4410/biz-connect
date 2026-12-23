BEGIN;
-- CreateTable
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL,
    "userId" INTEGER,
    "amount" INTEGER NOT NULL,
    "sandbox" BOOLEAN NOT NULL,
    "pendingFor" TEXT,
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "paymentKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "checkedAt" TIMESTAMP(3),

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_pendingFor_key" ON "Purchase"("pendingFor");

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_paymentKey_key" ON "Purchase"("paymentKey");

-- CreateIndex
CREATE INDEX "Purchase_userId_createdAt_idx" ON "Purchase"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Purchase_status_checkedAt_idx" ON "Purchase"("status", "checkedAt");

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Purchase" ENABLE ROW LEVEL SECURITY;
COMMIT;
