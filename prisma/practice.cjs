// Emit a fresh private schema without copying any production member data.
const { execFileSync } = require("node:child_process");
const sql = execFileSync(
  process.execPath,
  [
    "node_modules/prisma/build/index.js",
    "migrate",
    "diff",
    "--from-empty",
    "--to-schema-datamodel",
    "prisma/schema.prisma",
    "--script",
  ],
  { encoding: "utf8" },
);
if (
  !sql.includes('CREATE TABLE "InstantRoom"') ||
  !sql.includes('CREATE TABLE "User"')
)
  throw Error("Schema generation failed");
const tables = Array.from(sql.matchAll(/CREATE TABLE "(\w+)"/g), (m) => m[1]);
console.log(`BEGIN;
CREATE SCHEMA practice;
REVOKE ALL ON SCHEMA practice FROM PUBLIC;
SET LOCAL search_path TO practice;
CREATE TABLE "Deck" (id INTEGER PRIMARY KEY, content BYTEA NOT NULL);
ALTER TABLE "Deck" ENABLE ROW LEVEL SECURITY;
CREATE TABLE "Owner" (id INTEGER PRIMARY KEY REFERENCES public."User"(id) ON DELETE CASCADE);
INSERT INTO "Owner" SELECT id FROM public."User" WHERE role='ADMIN' AND "isMaster" AND "approvalStatus"='APPROVED' ORDER BY id LIMIT 1;
ALTER TABLE "Owner" ENABLE ROW LEVEL SECURITY;
${sql.replace('CREATE SCHEMA IF NOT EXISTS "public";', "")}
${tables.map((t) => 'ALTER TABLE "' + t + '" ENABLE ROW LEVEL SECURITY;').join("\n")}
${Array.from(sql.matchAll(/CREATE TABLE "(\w+)" \(\s*"id" SERIAL/g), (m) => 'ALTER SEQUENCE "' + m[1] + '_id_seq" RESTART WITH 1100000000;').join("\n")}
COMMIT;`);
