import { pendingSocial } from "@/lib/social";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import LandingClient from "./LandingClient";

export const metadata = {
  title: "BizConnect | 글로벌 전시·비즈니스 매칭과 온라인 멘토링",
  description:
    "국내외 전시와 수출 상담회에서 스타트업, 투자자, 바이어를 연결합니다. 파트너 탐색부터 일정 조율, 화상 미팅과 멘토링 일지까지 BizConnect에서 관리하세요.",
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
