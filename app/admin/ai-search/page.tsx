import {currentId} from "@/lib/currentId";
import {paidMember} from "@/lib/plan";
import {redirect} from "next/navigation";
// app/admin/ai-search/page.tsx
import { activeDb } from "@/lib/practice";
import AiSearchClient from "./AiSearchClient";

export default async function AiSearchPage() {
  const db = await activeDb();
  if((await paidMember(await currentId()))?.role!=="ADMIN") redirect("/hub?view=access");
  // 승인된 모든 회원사의 회사명 목록 (한글 + 영문 모두)
  const users = await db.user.findMany({
    where: { approvalStatus: "APPROVED" },
    select: { companyName: true, companyNameEn: true },
  });

  const companyNamesRaw: string[] = users.flatMap((u: any) =>
    [u.companyName, u.companyNameEn].filter((v: any): v is string => typeof v === "string" && v.length > 0)
  );
  const registeredCompanyNames = [...new Set(companyNamesRaw)];

  return <AiSearchClient registeredCompanyNames={registeredCompanyNames} />;
}