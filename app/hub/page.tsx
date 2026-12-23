import { redirect } from "next/navigation";
import { currentId } from "@/lib/currentId";
import { checkoutMode } from "@/lib/payments";
import { activeDb, isPractice } from "@/lib/practice";
import { autoExpirePastMeetings } from "../api/meetings/expire/action";
import Hub from "./Hub";
import "./hub.css";

const basic = { id: true, companyName: true, role: true } as const;
async function load(id: number) {
  const db = await activeDb();
  const me = await db.user.findFirst({
    where: { id, approvalStatus: "APPROVED" },
    include: {
      access: true,
      bookmarks: true,
      purchases: {
        where: {
          sandbox: false,
          status: "DONE",
          validUntil: { gt: new Date() },
        },
        select: { validUntil: true },
        orderBy: { validUntil: "desc" },
        take: 1,
      },
    },
  });
  if (!me) redirect("/login");
  const admin = me.role === "ADMIN";
  await autoExpirePastMeetings();
  const [people, programs, slots, offers, meetings] = await Promise.all([
    db.user.findMany({
      where: admin
        ? {}
        : {
            approvalStatus: "APPROVED",
            role: me.role === "BUYER" ? "SELLER" : "BUYER",
          },
      select: {
        ...basic,
        primaryRegion: true,
        industrySector: true,
        investmentStage: true,
        primaryTech: true,
        preferredPartners: true,
        preferredLanguage: true,
        userType: true,
        access: {
          select: { verified: true, ...(admin ? { paidUntil: true } : {}) },
        },
        ...(admin ? { email: true, name: true } : {}),
      },
      orderBy: { companyName: "asc" },
    }),
    db.program.findMany({
      where: admin
        ? {}
        : {
            members: {
              some: { userId: id, status: { in: ["ACTIVE", "PENDING"] } },
            },
          },
      select: {
        title: true,
        id: true,
        color: true,
        description: true,
        archived: true,
        ...(admin ? { code: true } : {}),
        members: {
          where: admin
            ? {}
            : {
                OR: [
                  { userId: id },
                  {
                    status: "ACTIVE",
                    program: {
                      members: { some: { userId: id, status: "ACTIVE" } },
                    },
                  },
                ],
              },
          select: {
            userId: true,
            status: true,
            ...(admin ? { user: { select: basic } } : {}),
          },
        },
      },
      orderBy: { id: "desc" },
    }),
    db.timeSlot.findMany({
      where: {
        status: "OPEN",
        startTime: { gt: new Date() },
        OR: [
          { sellerId: id },
          { buyerId: id },
          me.role === "BUYER"
            ? { seller: { approvalStatus: "APPROVED" } }
            : { buyer: { approvalStatus: "APPROVED" } },
        ],
      },
      select: {
        id: true,
        buyerId: true,
        sellerId: true,
        startTime: true,
        endTime: true,
        location: true,
      },
      orderBy: { startTime: "asc" },
    }),
    db.slotOffer.findMany({
      where: admin ? {} : { OR: [{ senderId: id }, { recipientId: id }] },
      select: {
        id: true,
        state: true,
        sourceId: true,
        programId: true,
        options: true,
        meetingId: true,
        recipientId: true,
        senderId: true,
        ...(!admin ? { note: true } : {}),
      },
      orderBy: { id: "desc" },
    }),
    db.meeting.findMany({
      where: admin
        ? {}
        : { OR: [{ buyerId: id }, { sellerId: id }, { picId: id }] },
      select: {
        id: true,
        status: true,
        buyer: { select: basic },
        seller: { select: basic },
        createdAt: true,
        rejectionReason: true,
        proposal: true,
        timeSlot: { select: { startTime: true, endTime: true } },
        videoRoom: { select: { endedAt: true } },
        journal: { select: { submittedAt: true } },
        outcomes: { where: admin ? {} : { userId: id } },
        offer: { select: { programId: true, sourceId: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const fields = [
    me.name,
    me.phone,
    me.jobTitle,
    me.companyName,
    me.primaryRegion,
    me.industrySector,
    me.preferredPartners,
    me.linkedinUrl,
  ];
  return {
    me: {
      checkout: checkoutMode(admin, isPractice(db)),
      id,
      role: me.role,
      company: me.companyName,
      paid:
        [me.access?.paidUntil, me.purchases[0]?.validUntil].sort(
          (a, b) => (b?.getTime() ?? 0) - (a?.getTime() ?? 0),
        )[0] ?? null,
      verified: !!me.access?.verified,
      progress: Math.round(
        (100 * fields.filter((v) => v?.trim()).length) / fields.length,
      ),
      region: me.primaryRegion,
      sector: me.industrySector,
      tech: me.primaryTech,
      stage: me.investmentStage,
      goals: me.preferredPartners,
      language: me.preferredLanguage,
    },
    admin,
    people,
    programs,
    slots,
    offers,
    meetings,
    marks: me.bookmarks,
    now: new Date(),
  };
}
export type Data = Awaited<ReturnType<typeof load>>;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; join?: string }>;
}) {
  const { join } = await searchParams;
  const id = await currentId();
  if (join && !id)
    return (
      <div className="hub">
        <div className="shell">
          <article>
            <h2>프로그램 초대 · Program invitation</h2>
            <p>
              로그인 후 이 링크를 다시 열거나 내 활동 → 프로그램에서 아래 코드를
              입력하세요.
            </p>
            <p>
              After sign-in, reopen this link or enter the code under My hub →
              Programs.
            </p>
            <strong>{join.slice(0, 50)}</strong>
            <p>
              <a href="/login">로그인 · Sign in →</a>
            </p>
          </article>
        </div>
      </div>
    );
  if (!id) redirect("/login");
  return <Hub data={await load(id)} join={join} />;
}
