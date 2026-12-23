import { pendingSocial } from "@/lib/social";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import LandingClient from "./LandingClient";

export const metadata = {
  title: "BizConnect | 글로벌 전시·비즈니스 매칭과 온라인 멘토링",
  description:
    "대규모 수출 상담회부터 상시 멘토링까지, 참가자가 직접 파트너와 시간을 선택하고 운영자는 미팅 일정과 상담일지, 성과 보고를 한곳에서 관리합니다.",
};
export default async function LandingPage() {
  const session = await getServerSession(authOptions);

  if (session) {
    const role = (session.user as any)?.role;
    if (role === "ADMIN") redirect("/admin");
    if (role === "BUYER") redirect("/buyer");
    if (role === "SELLER") redirect("/seller");
  }

  return (
    <LandingClient onboarding={(await pendingSocial())?.purpose === "member"} />
  );
}
