import Link from "next/link";
import { isCurrentAdmin } from "@/lib/adminAccess";
import { redirect } from "next/navigation";
import { activeDb } from "@/lib/practice";

export default async function Journals({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const db = await activeDb();
  if (!(await isCurrentAdmin())) redirect("/");
  const page = Math.max(
    1,
    Math.min(1000000, Math.trunc(Number((await searchParams).page)) || 1),
  );
  const instant = await db.instantRoom.findMany({
    where: { submittedAt: { not: null } },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 20,
    take: 21,
    select: {
      id: true,
      topic: true,
      advice: true,
      nextSteps: true,
      submittedAt: true,
      host: { select: { name: true, companyName: true } },
    },
  });
  const journals = await db.mentoringJournal.findMany({
    where: { submittedAt: { not: null } },
    orderBy: [{ submittedAt: "desc" }, { meetingId: "desc" }],
    skip: (page - 1) * 20,
    take: 21,
    include: {
      author: { select: { companyName: true, name: true } },
      meeting: {
        select: {
          seller: { select: { companyName: true } },
          timeSlot: { select: { startTime: true } },
        },
      },
    },
  });
  const format = (d: Date) =>
    d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  return (
    <div className="mx-auto max-w-4xl p-5 sm:p-8 space-y-4">
      <Link href="/admin" className="font-bold text-blue-700">
        ← 관리자 대시보드
      </Link>
      <header className="account-banner rounded-2xl">
        <span>BizConnect</span>
        <h1>제출된 멘토링 일지</h1>
      </header>
      {instant.slice(0, 20).map((j) => (
        <details
          key={"instant" + j.id}
          className="rounded-2xl border border-slate-200 p-5 bg-white wrap-anywhere"
        >
          <summary className="font-bold">
            즉석 미팅 #{j.id} · {j.topic}
            <p className="mt-2 text-sm font-medium text-slate-600">
              {j.host.companyName} · {j.host.name} · 제출{" "}
              {format(j.submittedAt!)} KST
            </p>
          </summary>
          <h2 className="font-bold mt-4">논의 내용과 의견</h2>
          <p className="whitespace-pre-wrap my-3">{j.advice}</p>
          <h2 className="font-bold">후속 조치 및 실행 계획</h2>
          <p className="whitespace-pre-wrap my-3">{j.nextSteps}</p>
        </details>
      ))}
      {!instant.length && !journals.length && (
        <p className="rounded-2xl bg-white p-6">제출된 일지가 없습니다.</p>
      )}
      {journals.slice(0, 20).map((j) => (
        <details
          key={j.meetingId}
          className="rounded-2xl border border-slate-200 p-5 bg-white wrap-anywhere"
        >
          <summary className="font-bold">
            {j.meeting.seller.companyName} · {j.topic}
            <p className="mt-2 text-sm font-medium text-slate-600">
              {j.author.companyName} · {j.author.name} · 제출{" "}
              {format(j.submittedAt!)} KST
            </p>
          </summary>
          <p className="my-4 text-sm">
            미팅 #{j.meetingId} ·{" "}
            {j.meeting.timeSlot && format(j.meeting.timeSlot.startTime)} KST
          </p>
          <h2 className="font-bold">논의 내용과 멘토 의견</h2>
          <p className="whitespace-pre-wrap my-3">{j.advice}</p>
          <h2 className="font-bold">후속 조치 및 실행 계획</h2>
          <p className="whitespace-pre-wrap my-3">{j.nextSteps}</p>
        </details>
      ))}
      <div className="flex gap-5 text-blue-700">
        {page > 1 && <Link href={`?page=${page - 1}`}>이전</Link>}
        {(instant.length > 20 || journals.length > 20) && (
          <Link href={`?page=${page + 1}`}>다음</Link>
        )}
      </div>
    </div>
  );
}
