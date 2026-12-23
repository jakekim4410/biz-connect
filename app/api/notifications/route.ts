import { currentId } from "@/lib/currentId";
import { activeDb, table, isPractice, isReviewer } from "@/lib/practice";
import { publicKey } from "@/lib/notify";
import { destination, type Kind } from "@/lib/noticeText";

export async function GET() {
  const userId = await currentId();
  if (!userId) return new Response(null, { status: 401 });
  return inbox(userId);
}
async function inbox(userId: number) {
  const db = await activeDb();
  const [items, unread, chats] = await Promise.all([
    db.appNotice.findMany({
      where: { userId },
      orderBy: { id: "desc" },
      take: 30,
      include: { user: { select: { role: true } } },
    }),
    db.appNotice.count({ where: { userId, readAt: null } }),
    db.appNotice.groupBy({
      by: ["meetingId"],
      where: {
        userId,
        kind: "message",
        readAt: null,
        meetingId: { not: null },
      },
    }),
  ]);
  const caller = { name: true, companyName: true };
  const ids = (prefix: string) =>
    items.flatMap((n) =>
      n.kind.startsWith(prefix) && n.meetingId ? [n.meetingId] : [],
    );
  const instantIds = ids("instant"),
    scheduledIds = ids("invitation");
  const [rooms, meetings] = await Promise.all([
    instantIds.length
      ? db.instantRoom.findMany({
          where: { id: { in: instantIds }, seats: { some: { userId } } },
          select: {
            id: true,
            endedAt: true,
            expiresAt: true,
            host: { select: caller },
          },
        })
      : [],
    scheduledIds.length
      ? db.meeting.findMany({
          where: {
            id: { in: scheduledIds },
            videoInvites: { some: { userId } },
            status: { in: ["ACCEPTED", "CONFIRMED"] },
          },
          select: {
            id: true,
            buyer: { select: caller },
            pic: { select: { ...caller, role: true } },
            timeSlot: { select: { startTime: true, endTime: true } },
            videoRoom: { select: { endedAt: true } },
          },
        })
      : [],
  ]);
  const now = Date.now();
  const seen = new Set<string>();
  function describe(n: (typeof items)[number]) {
    const kind = n.kind.startsWith("instant")
      ? "instant"
      : n.kind.startsWith("invitation")
        ? "invitation"
        : (n.kind as Kind);
    const base = {
      id: n.id,
      kind,
      meetingId: n.meetingId,
      read: !!n.readAt,
      time: n.createdAt,
      url: destination(kind, n.meetingId, n.user.role),
    };
    if (kind !== "instant" && kind !== "invitation") return base;
    const key = kind + ":" + n.meetingId;
    const replaced = seen.has(key);
    seen.add(key);
    const room =
      kind === "instant" ? rooms.find((r) => r.id === n.meetingId) : undefined;
    const meeting =
      kind === "invitation"
        ? meetings.find((m) => m.id === n.meetingId)
        : undefined;
    const host =
      room?.host ??
      (meeting?.pic?.role === "BUYER" &&
      meeting.pic.companyName === meeting.buyer.companyName
        ? meeting.pic
        : meeting?.buyer);
    const end = room?.expiresAt ?? meeting?.timeSlot?.endTime;
    const active =
      !replaced &&
      !!end &&
      end.getTime() > now &&
      !room?.endedAt &&
      !meeting?.videoRoom?.endedAt;
    const start = meeting?.timeSlot?.startTime;
    const later = !!start && start.getTime() > now + 600000;
    const declined = n.kind.endsWith("Declined"),
      accepted = n.kind.endsWith("Accepted");
    const missed =
      !accepted &&
      !declined &&
      !later &&
      (!active || now - n.createdAt.getTime() >= 45000);
    return {
      ...base,
      host: host?.name,
      company: host?.companyName,
      active: active && !declined,
      later,
      start,
      missed,
      declined,
      accepted,
      expires: end,
    };
  }
  return Response.json(
    {
      publicKey:
        isPractice(db) && !(await isReviewer()) ? undefined : publicKey,
      unread,
      chats: chats.map((c) => c.meetingId),
      items: items.map(describe),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: Request) {
  const db = await activeDb();
  const userId = await currentId();
  if (!userId) return new Response(null, { status: 401 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const { id, through, sync, visible, answer } = await req.json();
  if (sync === true) {
    if (visible === false) {
      await db.presence.deleteMany({ where: { userId } });
      return inbox(userId);
    }
    await db.$executeRaw`INSERT INTO ${table(db, "Presence")} ("userId","seenAt")
    SELECT id, CURRENT_TIMESTAMP FROM ${table(db, "User")} WHERE id=${userId} AND "approvalStatus"='APPROVED'
    ON CONFLICT ("userId") DO UPDATE SET "seenAt"=CURRENT_TIMESTAMP WHERE "Presence"."seenAt"<CURRENT_TIMESTAMP-INTERVAL '20 seconds'`;
    return inbox(userId);
  }
  if (!Number.isSafeInteger(id) || id < 1)
    return new Response(null, { status: 400 });
  if (answer !== undefined) {
    if (answer !== "accept" && answer !== "decline")
      return new Response(null, { status: 400 });
    const n = await db.appNotice.findFirst({
      where: { id, userId, kind: { in: ["instant", "invitation"] } },
    });
    if (!n?.meetingId) return new Response(null, { status: 409 });
    const meetingId = n.meetingId,
      instant = n.kind === "instant";
    const ok = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ${table(db, instant ? "InstantRoom" : "Meeting")} WHERE id=${meetingId} FOR UPDATE`;
      const latest = await tx.appNotice.findFirst({
        where: {
          userId,
          meetingId,
          kind: { in: [n.kind, n.kind + "Declined", n.kind + "Accepted"] },
        },
        orderBy: { id: "desc" },
      });
      if (!latest || latest.id !== id || latest.kind !== n.kind) return false;
      const valid = instant
        ? await tx.instantRoom.findFirst({
            where: {
              id: meetingId,
              endedAt: null,
              expiresAt: { gt: new Date() },
              seats: { some: { userId } },
            },
            select: { id: true },
          })
        : await tx.meeting.findFirst({
            where: {
              id: meetingId,
              status: { in: ["ACCEPTED", "CONFIRMED"] },
              videoInvites: { some: { userId } },
              timeSlot: { endTime: { gt: new Date() } },
              OR: [{ videoRoom: null }, { videoRoom: { endedAt: null } }],
            },
            select: { id: true },
          });
      if (!valid) return false;
      if (answer === "decline") {
        if (instant)
          await tx.instantSeat.delete({
            where: { roomId_userId: { roomId: meetingId, userId } },
          });
        else
          await tx.videoInvite.delete({
            where: { meetingId_userId: { meetingId, userId } },
          });
      }
      await tx.appNotice.update({
        where: { id },
        data: {
          readAt: new Date(),
          kind: n.kind + (answer === "accept" ? "Accepted" : "Declined"),
        },
      });
      return true;
    });
    return new Response(null, { status: ok ? 204 : 409 });
  }
  await db.appNotice.updateMany({
    where: { userId, readAt: null, id: through ? { lte: id } : id },
    data: { readAt: new Date() },
  });
  return new Response(null, { status: 204 });
}
