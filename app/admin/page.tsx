import { isCurrentAdmin } from "@/lib/adminAccess";
import InvitedMeetings from "@/components/InvitedMeetings";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import AdminClient from "./AdminClient";

export default async function AdminPage() {
  const session = await getServerSession(authOptions);

  if (!session || !await isCurrentAdmin()) {
    redirect("/login");
  }

  // 매칭 상태 카운트 구하기
  const [userCount, slotCount, activeMatches, pendingMatches] = await Promise.all([
    db.user.count(),
    db.timeSlot.count(),
    db.meeting.count({ where: { status: { in: ["ACCEPTED", "CONFIRMED"] } } }),
    db.meeting.count({ where: { status: "PENDING" } }),
  ]);

  // 유저 정보 가져올 때 onePager 정보 포함
  const users = await db.user.findMany({ 
    include: { onePager: true },
    orderBy: { createdAt: "desc" } 
  });

  const timeSlots = await db.timeSlot.findMany({
    include: { buyer: true },
    orderBy: { startTime: "desc" },
  });

  // 미팅 정보 가져올 때 상대 셀러의 onePager 정보도 포함 (엑셀 출력용)
  const meetings = await db.meeting.findMany({
    include: { 
      buyer: true, 
      seller: { include: { onePager: true } }, 
      timeSlot: true 
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="workspace min-h-screen relative overflow-clip bg-[#f4f7fa] font-pretendard text-[#121926]">
      {/* Background Animated Blobs */}
      <div className="absolute top-[-10%] left-[-5%] w-[150%] md:w-[45%] h-[40%] bg-indigo-300/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-5%] w-[100%] md:w-[40%] h-[50%] bg-blue-300/10 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="relative z-10 p-4 md:p-8 lg:p-12 max-w-7xl mx-auto">
        <header className="account-banner mb-6"><span>BizConnect Admin</span><h1>운영 대시보드</h1><p>회원 승인, 매칭 일정과 멘토링 일지를 관리하세요.</p></header>

        <InvitedMeetings userId={Number((session.user as {id?:string}).id)}/>
        <AdminClient
          stats={{ userCount, slotCount, activeMatches, pendingMatches }}
          users={users} 
          timeSlots={timeSlots} 
          meetings={meetings} 
        />
      </div>
    </div>
  );
}