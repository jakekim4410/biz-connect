BEGIN;
-- CreateTable
CREATE TABLE "VideoRoom" (
    "meetingId" INTEGER NOT NULL,
    "mentorKey" TEXT,
    "guestKey" TEXT,
    "offer" TEXT,
    "answer" TEXT,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "VideoRoom_pkey" PRIMARY KEY ("meetingId")
);

-- CreateTable
CREATE TABLE "MentoringJournal" (
    "meetingId" INTEGER NOT NULL,
    "authorId" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "advice" TEXT NOT NULL,
    "nextSteps" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),

    CONSTRAINT "MentoringJournal_pkey" PRIMARY KEY ("meetingId")
);

-- CreateIndex
CREATE INDEX "MentoringJournal_submittedAt_idx" ON "MentoringJournal"("submittedAt");

-- AddForeignKey
ALTER TABLE "VideoRoom" ADD CONSTRAINT "VideoRoom_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MentoringJournal" ADD CONSTRAINT "MentoringJournal_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MentoringJournal" ADD CONSTRAINT "MentoringJournal_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The application accesses these tables via its server-side Prisma role only.
ALTER TABLE "VideoRoom" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MentoringJournal" ENABLE ROW LEVEL SECURITY;
COMMIT;
