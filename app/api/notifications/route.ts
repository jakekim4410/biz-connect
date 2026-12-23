import { currentId } from "@/lib/currentId";
import { activeDb, table,isPractice, isReviewer } from "@/lib/practice";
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
  const instantIds = items.flatMap((n) =>
    n.kind === "instant" && n.meetingId ? [n.meetingId] : [],
  );
  const rooms = instantIds.length
    ? await db.instantRoom.findMany({
        where: { id: { in: instantIds }, seats: { some: { userId } } },
        select: {
          id: true,
          endedAt: true,
          expiresAt: true,
          host: { select: { name: true } },
        },
      })
    : [];
  return Response.json(
    {
      publicKey:isPractice(db) && !await isReviewer()?undefined:publicKey,
      unread,
      chats: chats.map((c) => c.meetingId),
      items: items.map((n) => ({
        id: n.id,
        kind: n.kind,
        meetingId: n.meetingId,
        host:
          n.kind === "instant"
            ? rooms.find(
                (r) =>
                  r.id === n.meetingId &&
                  !r.endedAt &&
                  r.expiresAt > new Date(),
              )?.host.name
            : undefined,
        read: !!n.readAt,
        time: n.createdAt,
        url: destination(n.kind as Kind, n.meetingId, n.user.role),
      })),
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
  const { id, through, sync, visible } = await req.json();
  if (sync === true) {
    if (visible === false) {
      await db.presence.deleteMany({ where: { userId } });
      return inbox(userId);
    }
    await db.$executeRaw`INSERT INTO ${table(db,"Presence")} ("userId","seenAt")
    SELECT id, CURRENT_TIMESTAMP FROM ${table(db,"User")} WHERE id=${userId} AND "approvalStatus"='APPROVED'
    ON CONFLICT ("userId") DO UPDATE SET "seenAt"=CURRENT_TIMESTAMP WHERE "Presence"."seenAt"<CURRENT_TIMESTAMP-INTERVAL '20 seconds'`;
    return inbox(userId);
  }
  if (!Number.isSafeInteger(id) || id < 1)
    return new Response(null, { status: 400 });
  await db.appNotice.updateMany({
    where: { userId, readAt: null, id: through ? { lte: id } : id },
    data: { readAt: new Date() },
  });
  return new Response(null, { status: 204 });
}
