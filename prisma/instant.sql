BEGIN;
CREATE TABLE IF NOT EXISTS "Presence" (
 "userId" integer PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "seenAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "Presence_seenAt_idx" ON "Presence" ("seenAt");
CREATE TABLE IF NOT EXISTS "InstantRoom" (
 id serial PRIMARY KEY,
 "hostId" integer NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "expiresAt" timestamp(3) NOT NULL,
 "endedAt" timestamp(3),
 topic text, advice text, "nextSteps" text, "savedAt" timestamp(3), "submittedAt" timestamp(3)
);
CREATE INDEX IF NOT EXISTS "InstantRoom_hostId_expiresAt_idx" ON "InstantRoom" ("hostId","expiresAt");
CREATE TABLE IF NOT EXISTS "InstantSeat" (
 "roomId" integer NOT NULL REFERENCES "InstantRoom"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "userId" integer NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 PRIMARY KEY ("roomId","userId")
);
CREATE INDEX IF NOT EXISTS "InstantSeat_userId_idx" ON "InstantSeat" ("userId");
ALTER TABLE "Presence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InstantRoom" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InstantSeat" ENABLE ROW LEVEL SECURITY;
COMMIT;
