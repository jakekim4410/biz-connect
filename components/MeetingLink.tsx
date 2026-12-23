import Link from "next/link";
import { Video, NotebookPen } from "lucide-react";
import { useI18n } from "@/lib/i18n";

type Meeting = {
  id: number;
  buyerId: number;
  sellerId: number;
  pic?: { role: string; id: number; companyName: string } | null;
  journal?: { authorId: number; submittedAt: string | null } | null;
  timeSlot: { endTime: string };
};

export default function MeetingLink({ meeting: m, user, ended }: {
  ended: boolean;
  meeting: Meeting; user: { id: number; role: string; companyName: string };
}) {
  const { locale } = useI18n();
  const ko = locale === "ko";
  const mentor = user.role === "BUYER";
  const assigned = m.pic?.role === "BUYER" && m.pic.companyName === user.companyName ? m.pic.id : m.buyerId;
  if (user.id !== (mentor ? assigned : m.sellerId) || !m.timeSlot) return null;
  if (ended && !mentor) return null;
  const label = m.journal?.submittedAt ? (ko ? "제출 일지 보기" : "View journal")
    : m.journal ? (ko ? "일지 이어쓰기" : "Resume draft")
    : (ko ? "멘토링 일지 작성" : "Write journal");
  return (
    <Link href={`/meetings/${m.id}`} prefetch={false}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-3 text-sm font-bold text-white whitespace-nowrap">
      {ended ? <NotebookPen size={17}/> : <Video size={17}/>}
      {ended ? label : mentor ? (ko ? "화상 미팅 · 일지" : "Video · Journal") : (ko ? "화상 미팅" : "Video meeting")}
    </Link>
  );
}
