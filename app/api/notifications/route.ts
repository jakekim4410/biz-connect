import { currentId } from "@/lib/currentId";
import { db } from "@/lib/db";
import { publicKey } from "@/lib/notify";
import { destination, type Kind } from "@/lib/noticeText";

export async function GET() {
  const userId = await currentId();
  if (!userId) return new Response(null, { status: 401 });
  const [items, unread] = await Promise.all([
    db.appNotice.findMany({
      where: { userId },
      orderBy: { id: "desc" },
      take: 30,
      include: { user: { select: { role: true } } },
    }),
    db.appNotice.count({ where: { userId, readAt: null } }),
  ]);
  return Response.json(
    {
      publicKey,
      unread,
      items: items.map((n) => ({
        id: n.id,
        kind: n.kind,
        read: !!n.readAt,
        time: n.createdAt,
        url: destination(n.kind as Kind, n.meetingId, n.user.role),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: Request) {
  const userId = await currentId();
  if (!userId) return new Response(null, { status: 401 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const { id, through } = await req.json();
  if (!Number.isSafeInteger(id) || id < 1)
    return new Response(null, { status: 400 });
  await db.appNotice.updateMany({
    where: { userId, readAt: null, id: through ? { lte: id } : id },
    data: { readAt: new Date() },
  });
  return new Response(null, { status: 204 });
}
