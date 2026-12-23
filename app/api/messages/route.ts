import { notify } from "@/lib/notify";
import { activeDb, table } from "@/lib/practice";
import { currentId } from "@/lib/currentId";

const include = {
  sender: {
    select: {
      id: true,
      name: true,
      nameEn: true,
      companyName: true,
      role: true,
    },
  },
};
const valid = (id: number) =>
  Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
const fail = (status: number) => new Response(null, { status });
const member = (uid: number) => [
  { buyerId: uid },
  { sellerId: uid },
  { picId: uid },
];

export async function GET(req: Request) {
  const db = await activeDb();
  const params = new URL(req.url).searchParams;
  const id = Number(params.get("meetingId")),
    after = Number(params.get("after"));
  if (!valid(id) || (after !== 0 && !valid(after))) return fail(400);
  const uid = await currentId();
  if (!uid) return fail(401);
  const result = await db.meeting.findFirst({
    where: { id, OR: member(uid) },
    select: {
      messages: {
        where: { id: { gt: after } },
        orderBy: { id: "asc" },
        include,
      },
    },
  });
  return result
    ? Response.json(result.messages, {
        headers: { "Cache-Control": "private, no-store" },
      })
    : fail(403);
}

export async function POST(req: Request) {
  const db = await activeDb();
  const uid = await currentId();
  if (!uid) return fail(401);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail(415);
  const { meetingId, content, clientId, readThrough } =
    (await req.json().catch(() => null)) ?? {};
  if (!valid(meetingId)) return fail(400);
  if (valid(readThrough)) {
    await db.appNotice.updateMany({
      where: {
        userId: uid,
        meetingId,
        kind: "message",
        readAt: null,
        OR: [{ messageId: { lte: readThrough } }, { messageId: null }],
      },
      data: { readAt: new Date() },
    });
    return fail(204);
  }
  if (
    typeof content !== "string" ||
    !content.trim() ||
    content.length > 4000 ||
    (clientId != null &&
      (typeof clientId !== "string" || !/^[a-zA-Z0-9-]{8,80}$/.test(clientId)))
  )
    return fail(400);
  // Serialize inserts per meeting so an incremental read cannot skip a late commit.
  const result = await db.$transaction(async (tx) => {
    const [m] = await tx.$queryRaw<
      { buyerId: number; sellerId: number; picId: number | null }[]
    >`SELECT "buyerId","sellerId","picId" FROM ${table(db,"Meeting")} WHERE id=${meetingId} AND ${uid} IN ("buyerId","sellerId","picId") FOR UPDATE`;
    if (!m) return null;
    if (clientId) {
      const existing = await tx.message.findUnique({
        where: {
          senderId_meetingId_clientId: { senderId: uid, meetingId, clientId },
        },
        include,
      });
      if (existing) return { msg: existing, others: [] };
    }
    const others = [...new Set([m.buyerId, m.sellerId, m.picId])].filter(
      (i): i is number => !!i && i !== uid,
    );
    const msg = await tx.message.create({
      data: { meetingId, senderId: uid, clientId, content: content.trim() },
      include,
    });
    if (others.length)
      await tx.appNotice.createMany({
        data: others.map((userId) => ({
          userId,
          meetingId,
          kind: "message",
          messageId: msg.id,
        })),
      });
    return { msg, others };
  });
  if (!result) return fail(403);
  if (result.others.length) notify("message", result.others, meetingId);
  return Response.json(result.msg);
}
