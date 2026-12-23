BEGIN;
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "clientId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Message_senderId_meetingId_clientId_key" ON "Message" ("senderId","meetingId","clientId");
CREATE INDEX IF NOT EXISTS "Message_meetingId_id_idx" ON "Message" ("meetingId","id");
ALTER TABLE "AppNotice" ADD COLUMN IF NOT EXISTS "messageId" INTEGER;
CREATE INDEX IF NOT EXISTS "AppNotice_userId_readAt_kind_meetingId_idx" ON "AppNotice" ("userId","readAt","kind","meetingId");
COMMIT;
