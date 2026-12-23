// One-time provisioning. Never copy members or credentials from the live schema.
const { PrismaClient } = require("@prisma/client");
const { execFileSync } = require("node:child_process");
const bcrypt = require("bcryptjs");
const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
async function provision() {
  const password = process.env.BIZ_REVIEW_PASSWORD;
  if (!password || password.length < 20) throw Error("Password required");
  const hash = await bcrypt.hash(password, 12);
  const schema = execFileSync(process.execPath, ["prisma/practice.cjs"], {
    encoding: "utf8",
  }).split("-- CreateSchema")[1]?.split("COMMIT;")[0]
    .replaceAll("RESTART WITH 1100000000", "RESTART WITH 1600000000");
  if (!schema?.includes('CREATE TABLE "User"') || /public|practice|\$body\$/i.test(schema))
    throw Error("Unexpected schema");
  await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("CREATE SCHEMA play_review");
    await tx.$executeRawUnsafe("REVOKE ALL ON SCHEMA play_review FROM PUBLIC");
    await tx.$executeRawUnsafe("SET LOCAL search_path TO play_review");
    await tx.$executeRawUnsafe("DO $body$ BEGIN\n" + schema + "\nEND $body$");
    await tx.$executeRaw`INSERT INTO play_review."User"
      (id,email,password,name,role,"companyName","jobTitle",phone,"privacyConsent")
      VALUES (1500000001,'play-review@bizconnect.team',${hash},'Demo Buyer','BUYER','Example Ventures','Partner','01000000000',true),
             (1500000002,'demo@example.invalid','!test','Demo Seller','SELLER','Example Robotics','Manager','01000000000',true)`;
    await tx.$executeRaw`INSERT INTO play_review."OnePager"
      ("userId","companyNameKr","companyNameEn","solutionSummary","productType","industrySector","updatedAt")
      VALUES (1500000002,'Example Robotics','Example Robotics','Automated quality inspection for manufacturers','Industrial robotics','Manufacturing',now())`;
    await tx.$executeRaw`INSERT INTO play_review."TimeSlot"
      ("sellerId","slotOwner","startTime","endTime",location,description)
      SELECT 1500000002,'SELLER',d,d+interval '30 minutes','온라인','Demo meeting'
      FROM generate_series(date_trunc('day',now()) + interval '1 day 4 hours',
        date_trunc('day',now()) + interval '90 days 4 hours', interval '3 days') d`;
  }, {timeout: 30000});
}
async function addRoles() {
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`CREATE TABLE IF NOT EXISTS play_review."Deck"(id INTEGER PRIMARY KEY,content BYTEA NOT NULL)`;
    await tx.$executeRaw`ALTER TABLE play_review."Deck" ENABLE ROW LEVEL SECURITY`;
    await tx.$executeRaw`INSERT INTO play_review."User"
      (id,email,password,name,role,"companyName","jobTitle",phone,"privacyConsent")
      VALUES (1500000003,'admin@example.invalid','!test','Demo Organizer','ADMIN','Example Events','Manager','01000000000',true) ON CONFLICT DO NOTHING`;
    await tx.$executeRaw`INSERT INTO play_review."MemberAccess" ("userId","paidUntil",verified,"changedBy","changedAt")
      SELECT id,now()+interval '1 year',true,1500000003,now() FROM play_review."User"
      WHERE id IN (1500000001,1500000002,1500000003) ON CONFLICT DO NOTHING`;
  });
}
(process.argv.includes("--roles-only") ? addRoles() : provision().then(addRoles)).then(() => console.log("Review schema initialized")).catch(e => {
  console.error("Provisioning stopped", e.code || e.message.slice(0,48), e.meta?.code);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
