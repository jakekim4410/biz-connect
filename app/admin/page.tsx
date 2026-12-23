import BrandWait from "@/components/BrandWait";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { activeDb } from "@/lib/practice";
import { currentId } from "@/lib/currentId";
import InvitedMeetings from "@/components/InvitedMeetings";
import {
  ArrowUpRight,
  ChevronRight,
  UserRoundCheck,
  CalendarDays,
  CreditCard,
  Handshake,
  ChartNoAxesCombined,
  NotebookPen,
  Users,
  Sparkles,
  Globe2,
  Layers,
} from "lucide-react";
import AdminClient from "./AdminClient";
import Pending from "./Pending";
import s from "./operations.module.css";

const tabs = [
  ["home", "운영 홈"],
  ["users", "회원 관리"],
  ["reservations", "슬롯 관리"],
  ["matches", "매칭 관리"],
] as const;
const url = (id: string) => (id === "home" ? "/admin" : "/admin?tab=" + id);
const tools = [
  ["/admin/journals", "멘토링 일지", NotebookPen],
  ["/hub?view=report", "성과 보고서", ChartNoAxesCombined],
  ["/hub?view=programs", "프로그램", Layers],
  ["/hub?view=access", "회원권 관리", Users],
  ["/billing", "결제 내역", CreditCard],
  ["/admin/ai-search", "AI 검색 · 유료", Sparkles],
] as const;

async function Overview() {
  const db = await activeDb();
  const [members, matches, slots] = await Promise.all([
    db.user.count({ where: { approvalStatus: "PENDING" } }),
    db.meeting.count({ where: { status: "PENDING" } }),
    db.timeSlot.findMany({
      where: { endTime: { gt: new Date() } },
      select: { startTime: true, buyer: { select: { companyName: true } } },
      orderBy: { startTime: "asc" },
      take: 2,
    }),
  ]);
  return (
    <div className={s.overview}>
      <section>
        <h2>운영 현황</h2>
        <Link href={url("users")}>
          <UserRoundCheck />
          <div>
            회원 승인
            <span>
              {members
                ? "승인 대기 " + members + "명"
                : "대기 중인 회원이 없습니다"}
            </span>
          </div>
          <ChevronRight />
          <Pending />
        </Link>
        <Link href={url("matches")}>
          <Handshake />
          <div>
            미팅 신청
            <span>
              {matches
                ? "검토 대기 " + matches + "건"
                : "대기 중인 신청이 없습니다"}
            </span>
          </div>
          <ChevronRight />
          <Pending />
        </Link>
        <Link href={url("reservations")}>
          <CalendarDays />
          <div>
            다가오는 슬롯
            {slots.length ? (
              slots.map((item, i) => (
                <span key={i}>
                  {item.startTime.toISOString().slice(0, 16).replace("T", " ")}{" "}
                  UTC · {item.buyer?.companyName}
                </span>
              ))
            ) : (
              <span>예정된 슬롯이 없습니다</span>
            )}
          </div>
          <ChevronRight />
          <Pending />
        </Link>
      </section>
      <section>
        <h2>운영 도구</h2>
        <div className={s.tools}>
          {tools.map(([href, label, Icon]) => (
            <Link key={href} href={href}>
              <Icon />
              {label}
              <ArrowUpRight />
              <Pending />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

async function Content({ tab }: { tab: string }) {
  const db = await activeDb();
  if (tab === "home") return <Overview />;
  const users =
    tab === "users"
      ? await db.user.findMany({
          include: { onePager: true },
          orderBy: { createdAt: "desc" },
        })
      : [];
  users.sort(
    (a, b) =>
      Number(b.approvalStatus === "PENDING") -
      Number(a.approvalStatus === "PENDING"),
  );
  const timeSlots =
    tab === "reservations"
      ? await db.timeSlot.findMany({
          include: { buyer: { select: { companyName: true, name: true } },seller:{select:{companyName:true,name:true}} },
          orderBy: { startTime: "desc" },
        })
      : [];
  const meetings =
    tab === "matches"
      ? await db.meeting.findMany({
          include: {
            buyer: { select: { companyName: true } },
            seller: {
              select: {
                companyName: true,
                onePager: { select: { pitchDeckUrl: true } },
              },
            },
            timeSlot: {
              select: { startTime: true, endTime: true, location: true },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : [];
  meetings.sort(
    (a, b) => Number(b.status === "PENDING") - Number(a.status === "PENDING"),
  );
  return (
    <AdminClient
      key={tab} activeTab={tab}
      users={users}
      timeSlots={timeSlots}
      meetings={meetings}
    />
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const db = await activeDb();
  const id = await currentId();
  if (
    !id ||
    (await db.user.findUnique({ where: { id }, select: { role: true } }))
      ?.role !== "ADMIN"
  )
    redirect("/login");
  const { tab } = await searchParams;
  const active = tabs.find(([k]) => k === tab)?.[0] ?? "home";
  return (
    <div className={"workspace " + s.root}>
      <header className={s.hero}>
        <div>
          <span>
            <Globe2 size={16} />
            BIZCONNECT OPERATIONS
          </span>
          <h1>운영 센터</h1>
          <p>회원 승인부터 미팅 조율, 멘토링 성과까지 관리하세요.</p>
        </div>
      </header>
      <nav className={s.nav} aria-label="관리자 메뉴">
        <div>
          {tabs.map(([id, label]) => (
            <Link
              href={url(id)}
              key={id}
              aria-current={active === id ? "page" : undefined}
            >
              {label}
              <Pending />
            </Link>
          ))}
          <Link href="/admin/journals">
            멘토링 일지
            <Pending />
          </Link>
          <Link href="/hub?view=report">
            성과 보고서
            <Pending />
          </Link>
        </div>
      </nav>
      <div className={s.body}>
        <Suspense fallback={null}>
          <InvitedMeetings userId={id} />
        </Suspense>
        <Suspense key={active} fallback={<BrandWait />}>
          <Content tab={active} />
        </Suspense>
      </div>
    </div>
  );
}
