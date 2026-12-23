import { isAppOrigin } from "@/lib/appOrigin";
import { cookies } from "next/headers";
import {
  actors,
  master,
  selection,
  practiceRole,
  practiceClient,
  isReviewer, reviewClient, reviewActors, reviewSelection,
  isPersona,
  type Persona,
} from "@/lib/practice";
import { price, days } from "@/lib/pass";
import { Prisma } from "@prisma/client";
import { media } from "@/lib/mediaServer";

type Tx = Prisma.TransactionClient;
const profiles = [
  [actors.ADMIN, "ADMIN", "운영 마스터", "운영 센터", "admin"],
  [actors.BUYER, "BUYER", "테스트 멘토", "브릿지벤처스", "buyer"],
  [actors.SELLER, "SELLER", "테스트 셀러", "루멘워크스", "seller"],
  [1000000004, "SELLER", "승인 대기 회원", "그린웨이브", "applicant"],
] as const;
async function seed(tx: Tx) {
  for (const [id, role, name, companyName, alias] of profiles) {
    const approved = alias !== "applicant";
    await tx.user.upsert({
      where: { id },
      update: {},
      create: {
        id,
        role,
        name,
        companyName,
        jobTitle: "담당자",
        phone: "01000000000",
        password: "!test",
        email: alias + "@example.invalid",
        approvalStatus: approved ? "APPROVED" : "PENDING",
        isMaster: true,
        privacyConsent: true,
        ...(approved
          ? {
              access: {
                create: {
                  paidUntil: new Date(Date.now() + days * 86400000),
                  verified: true,
                  changedBy: actors.ADMIN,
                },
              },
            }
          : {}),
        ...(id === actors.SELLER
          ? {
              onePager: {
                create: {
                  companyNameKr: companyName,
                  companyNameEn: "Lumen Works",
                  productType: "제조 품질 분석 플랫폼",
                  industrySector: "SaaS/B2B 솔루션 (SaaS & B2B)",
                  primaryTech: "컴퓨터 비전",
                  solutionSummary: "생산 라인에서 불량 원인을 분석합니다.",
                  investmentStage: "Seed",
                  picName: name,
                  contactEmail: "seller@example.invalid",
                },
              },
            }
          : {}),
      },
    });
  }
  if (
    !(await tx.timeSlot.count({
      where: { status: "OPEN", startTime: { gt: new Date() } },
    }))
  ) {
    const start = new Date(Date.now() + 2 * 3600000);
    start.setUTCMinutes(0, 0, 0);
    await tx.timeSlot.createMany({
      data: [
        { buyerId: actors.BUYER, slotOwner: "BUYER" },
        { sellerId: actors.SELLER, slotOwner: "SELLER" },
      ].map((owner, i) => ({
        ...owner,
        startTime: new Date(+start + 3600000 * i),
        endTime: new Date(+start + 3600000 * i + 1800000),
        location: "온라인",
        description: "테스트 상담 일정",
      })),
    });
  }
}
const fail = (status: number) => Response.json({ error: status }, { status });
export async function POST(req: Request) {
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    !isAppOrigin(req)
  )
    return fail(403);
  const { action, role, path } = (await req.json().catch(() => null)) ?? {};
  const jar = await cookies();
  const review = await isReviewer();
  if (review && (action === "exit" || action === "reset")) return fail(403);
  if (action === "exit") {
    jar.delete(selection);
    return Response.json({ url: "/admin" });
  }
  if (!review && !(await master())) return fail(403);
  const current = await practiceRole();
  if (!["switch", "solo", "meeting", "payment", "reset"].includes(action))
    return fail(400);
  if (
    action === "switch" &&
    (!role || typeof role !== "string" || !isPersona(role))
  )
    return fail(400);
  if (!current && ["payment", "reset"].includes(action)) return fail(403);
  if (action === "solo" && !media) return fail(503);
  const next: Persona =
    action === "switch"
      ? role
      : action === "meeting"
        ? "BUYER"
        : (current ?? "ADMIN");
  const demo = review ? reviewActors : actors;
  const uid = demo[next];
  const db = review ? reviewClient() : practiceClient();
  const url = await db.$transaction(
    async (tx) => {
      if (review) await tx.$queryRaw`SELECT id FROM play_review."User" WHERE id=1500000001 FOR UPDATE`;
      else await tx.$queryRaw`SELECT id FROM practice."Owner" FOR UPDATE`;
      if (!review && action === "reset") {
        // Deliberately no CASCADE or RESTART IDENTITY. Old meeting links must stay invalid.
        await tx.$executeRaw`TRUNCATE practice."User",practice."TimeSlot",practice."Meeting",practice."OnePager",practice."Message",practice."VideoRoom",practice."MentoringJournal",practice."VideoInvite",practice."SocialIdentity",practice."AppNotice",practice."PushDevice",practice."SignupAccount",practice."MemberAccess",practice."Interest",practice."Program",practice."Enrollment",practice."SlotOffer",practice."Outcome",practice."Purchase",practice."Presence",practice."InstantRoom",practice."InstantSeat",practice."Deck"`;
      }
      if (!review && (!current || action === "reset")) await seed(tx);
      const now = new Date();
      if (action === "solo") {
        const existing = await tx.instantRoom.findFirst({
          where: { hostId: uid, endedAt: null, expiresAt: { gt: now } },
        });
        const room =
          existing ??
          (await tx.instantRoom.create({
            data: { hostId: uid, expiresAt: new Date(+now + 3600000) },
          }));
        return "/instant/" + room.id;
      }
      if (action === "meeting") {
        const existing = await tx.meeting.findFirst({
          where: {
            buyerId: demo.BUYER,
            sellerId: demo.SELLER,
            status: "CONFIRMED",
            timeSlot: { startTime: { lte: now }, endTime: { gt: now } },
            OR: [{ videoRoom: null }, { videoRoom: { endedAt: null } }],
          },
        });
        const meeting =
          existing ??
          (await tx.meeting.create({
            data: {
              buyerId: demo.BUYER,
              sellerId: demo.SELLER,
              picId: demo.BUYER,
              status: "CONFIRMED",
              location: "온라인",
              timeSlotId: (
                await tx.timeSlot.create({
                  data: {
                    buyerId: demo.BUYER,
                    status: "CLOSED",
                    startTime: now,
                    endTime: new Date(+now + 1800000),
                    location: "온라인",
                  },
                })
              ).id,
            },
          }));
        return "/meetings/" + meeting.id;
      }
      if (action === "payment") {
        const paidUntil = new Date(+now + days * 86400000);
        await tx.purchase.create({
          data: {
            userId: uid,
            sandbox: true,
            amount: price,
            status: "DONE",
            approvedAt: now,
            validUntil: paidUntil,
          },
        });
        await tx.memberAccess.upsert({
          where: { userId: uid },
          create: { userId: uid, paidUntil, changedBy: demo.ADMIN },
          update: { paidUntil },
        });
        return "/billing";
      }
      if (current && action === "switch" && typeof path === "string") {
        const target = /^\/(instant|meetings|chat)\/(\d{1,10})$/.exec(path);
        if (target) {
          const id = Number(target[2]);
          if (id > 0 && id <= 2147483647) {
            if (target[1] === "instant") {
              const room = await tx.instantRoom.findFirst({
                where: {
                  id,
                  OR: [{ hostId: uid }, { seats: { some: { userId: uid } } }],
                },
              });
              if (room) return "/instant/" + id;
            } else {
              const m = await tx.meeting.findFirst({
                where: {
                  id,
                  OR: [{ buyerId: uid }, { sellerId: uid }, { picId: uid }],
                },
              });
              if (m) return "/" + target[1] + "/" + id;
            }
          }
        }
      }
      return "/" + next.toLowerCase();
    },
    { timeout: 15000 },
  );
  jar.set(review ? reviewSelection : selection, next, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.url.startsWith("https:"),
    path: "/",
  });
  return Response.json({ url });
}
