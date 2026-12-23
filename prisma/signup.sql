BEGIN;
CREATE TABLE IF NOT EXISTS "SignupAccount" (
  "provider" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "role" TEXT,
  "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("provider", "subject")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SignupAccount_email_key" ON "SignupAccount"("email");
ALTER TABLE "SignupAccount" ENABLE ROW LEVEL SECURITY;
COMMIT;
