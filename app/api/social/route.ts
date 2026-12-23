import {practiceRole} from "@/lib/practice";
import { pendingSocial } from "@/lib/social";
import { db } from "@/lib/db";
const fields = new Set([
  "role",
  "countryCode",
  "phoneLocal",
  "name",
  "nameEn",
  "jobTitle",
  "jobTitleEn",
  "companyName",
  "companyNameEn",
  "ceoNameKo",
  "ceoNameEn",
  "businessNumber",
  "industrySector",
  "customIndustry",
  "primaryTech",
  "investmentStage",
  "yearFounded",
  "primaryRegion",
  "secondaryRegion",
  "selectedType",
  "userTypeDetail",
  "preferredPartners",
  "linkedinUrl",
]);
export async function GET() {
  if(await practiceRole())return new Response(null,{status:403});
  const identity = await pendingSocial();
  const headers = { "Cache-Control": "no-store" };
  if (!identity) return Response.json(null, { headers });
  const { provider, subject, email, purpose } = identity;
  const account =
    purpose === "member"
      ? await db.signupAccount.findFirst({
          where: { provider, subject, email },
          select: { draft: true },
        })
      : null;
  if (purpose === "member" && !account) return Response.json(null, { headers });
  return Response.json(
    { email, provider, purpose, draft: account?.draft },
    { headers },
  );
}
export async function POST(request: Request) {
  if(await practiceRole())return new Response(null,{status:403});
  const identity = await pendingSocial();
  if (identity?.purpose !== "member")
    return new Response(null, { status: 401 });
  if (request.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 415 });
  const data = await request.json().catch(() => null);
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    Object.entries(data).some(
      ([k, v]) => !fields.has(k) || typeof v !== "string" || v.length > 4000,
    )
  )
    return new Response(null, { status: 400 });
  const { provider, subject, email } = identity;
  const saved = await db.signupAccount.updateMany({
    where: { provider, subject, email },
    data: { draft: data },
  });
  return new Response(null, { status: saved.count === 1 ? 204 : 409 });
}
