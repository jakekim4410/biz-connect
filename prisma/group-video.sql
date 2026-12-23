BEGIN;
-- CreateTable
CREATE TABLE "VideoInvite" (
    "meetingId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "VideoInvite_pkey" PRIMARY KEY ("meetingId","userId")
);

-- CreateIndex
CREATE INDEX "VideoInvite_userId_idx" ON "VideoInvite"("userId");

-- AddForeignKey
ALTER TABLE "VideoInvite" ADD CONSTRAINT "VideoInvite_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VideoInvite" ADD CONSTRAINT "VideoInvite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VideoInvite" ENABLE ROW LEVEL SECURITY;
COMMIT;
