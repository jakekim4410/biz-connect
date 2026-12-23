import MasterTools from "@/components/MasterTools";
import { master,practiceRole } from "@/lib/practice";
import {pendingSocial} from "@/lib/social";
import GuestNav from "@/components/GuestNav";
import QuickMeeting from "@/components/QuickMeeting";
import AppMenu from "@/components/AppMenu";
import "./style.css";
import { getServerSession } from "next-auth";
import { authOptions } from "../lib/auth";
import LogoutButton from "../components/LogoutButton";
import { NextAuthProvider } from "../components/NextAuthProvider";
import { I18nProvider } from "../lib/i18n";
import LocaleSwitcher from "../components/LocaleSwitcher";
import Link from "next/link";
import NavUserInfo from "../components/NavUserInfo";

export const metadata = { metadataBase:new URL(process.env.NEXTAUTH_URL || "https://biz-connect-two.vercel.app"), openGraph:{siteName:"BizConnect",type:"website",title:"BizConnect",description:"복잡한 미팅 운영을 단순하게, 비즈니스 연결을 더 가치 있게."}, title: "BizConnect | 상담 일정과 화상 미팅, 멘토링 일지 관리", icons: { icon: "/mark.svg", apple: "/connect-180.png" } };

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  const onboarding = !session && (await pendingSocial())?.purpose==="member";
  const user = session?.user as any;
  const canPractice = user?.practice || (user?.role==="ADMIN" && await master());
  const role=canPractice?await practiceRole():null;

  return (
    <html lang="ko">
      <body className="antialiased font-sans bg-[#f4f7fa]">
        <NextAuthProvider>
          <I18nProvider>
            {/* 상단 네비게이션 바 */}
            <nav data-guest={!session || undefined} className="bg-white/90 backdrop-blur-md border-b border-slate-200 h-16 sticky top-0 z-50 text-slate-900 w-full">
              <div className="max-w-[1200px] w-[92%] mx-auto h-full flex justify-between items-center gap-2">

                {/* 왼쪽 영역: 로고 + 배지 (shrink-0으로 로고가 찌그러지지 않게 함) */}
                <div className="flex items-center gap-2 sm:gap-4 shrink-0 overflow-hidden">
                  <Link
                    href={session ? (user.role === "ADMIN" ? "/admin" : user.role === "BUYER" ? "/buyer" : "/seller") : "/"}
                    className="brand-lockup"
                  >BizConnect</Link>

                  {session && (
                    <div className="hidden lg:flex items-center shrink-0">
                      {user.role === "ADMIN" && (
                        <span className="text-[10px] font-black bg-rose-50 text-rose-600 px-2 py-0.5 rounded-lg border border-rose-100 uppercase">Admin</span>
                      )}
                      {user.role === "BUYER" && (
                        <span className="text-[10px] font-black bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-lg border border-indigo-100 uppercase">Buyer</span>
                      )}
                      {user.role === "SELLER" && (
                        <span className="text-[10px] font-black bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-lg border border-emerald-100 uppercase">Seller</span>
                      )}
                    </div>
                  )}
                </div>

                {!session && <GuestNav />}
                {/* 오른쪽 영역: 언어설정 + 유저정보 + 로그아웃 (shrink-0으로 버튼들이 밀리지 않게 함) */}
                <div className="flex items-center gap-0.5 sm:gap-4 shrink-0">
                  <AppMenu signedIn={!!session} />
                  <LocaleSwitcher onboarding={onboarding} guest={!session} />

                  {session ? (
                    <>
                      {/* 유저 이름 (모바일에선 숨기고 싶다면 여기에 hidden sm:block 추가 가능) */}
                      <NavUserInfo user={user} />

                      <div className="pl-2 border-l border-slate-200 h-6 flex items-center shrink-0">
                        <LogoutButton practice={!!role} />
                      </div>
                    </>
                  ) : null}
                </div>

              </div>
            </nav>

            {/* 메인 콘텐츠 영역 */}
            <main className="min-h-[calc(100dvh-4rem)]">
              {canPractice && <MasterTools role={role}/>}
              {session&&<QuickMeeting/>}
              {children}
            </main>
          </I18nProvider>
        </NextAuthProvider>
      </body>
    </html>
  );
}