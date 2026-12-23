import { currentId } from "@/lib/currentId";
import { activeDb, table, isPractice } from "@/lib/practice";
import { media, issueEntry, closeRoom, roomName } from "@/lib/mediaServer";
import { capacity } from "@/lib/meetingTime";
import { notify } from "@/lib/notify";

const fail = (status: number) => Response.json({ error: status }, { status });
const ok = (data: object) =>
  Response.json(data, { headers: { "Cache-Control": "no-store" } });
const profile = { id: true, name: true, companyName: true } as const;
const eligible = {
  approvalStatus: "APPROVED",
  role: { in: ["SELLER", "BUYER", "ADMIN"] },
};
const valid = (id: number) =>
  Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
const recent = () => ({ seenAt: { gt: new Date(Date.now() - 45000) } });

export async function POST(req: Request) {
  const db = await activeDb();
  const practice=isPractice(db);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail(415);
  const uid = await currentId();
  if (!uid) return fail(401);
  const body = await req.json().catch(() => null);
  if (!body) return fail(400);
  const { action, meetingId: id, userId } = body;
  const actor = await db.user.findFirst({
    where: { ...eligible, id: uid },
    select: profile,
  });
  if (!actor) return fail(403);
  if (!media) return fail(503);
  const now = new Date();
  if (action === "create") {
    const room = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ${table(db,"User")} WHERE id=${uid} FOR UPDATE`;
      const active = await tx.instantRoom.findFirst({
        where: { hostId: uid, endedAt: null, expiresAt: { gt: now } },
        select: { id: true },
      });
      if (active) return active;
      return tx.instantRoom.create({
        data: { hostId: uid, expiresAt: new Date(now.getTime() + 3600000) },
        select: { id: true },
      });
    });
    return ok(room);
  }
  if (action === "list") {
    return ok({
      rooms: await db.instantRoom.findMany({
        where: {
          OR: [
            { hostId: uid },
            {
              seats: { some: { userId: uid } },
              endedAt: null,
              expiresAt: { gt: now },
            },
          ],
        },
        select: {
          id: true,
          hostId: true,
          createdAt: true,
          expiresAt: true,
          endedAt: true,
          submittedAt: true,
          host: { select: profile },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      uid,
    });
  }
  if (!valid(id)) return fail(400);
  // Negative media keys isolate these calls from calendar meeting IDs.
  const key = -id;
  if (action === "load" || action === "entry" || action === "online") {
    const room = await db.instantRoom.findUnique({
      where: { id },
      include: {
        host: { select: profile },
        seats: { include: { user: { select: profile } } },
      },
    });
    const owner = room?.hostId === uid;
    if (!room || (!owner && !room.seats.some((s) => s.userId === uid)))
      return fail(403);
    const ended = !!room.endedAt || room.expiresAt <= now;
    if (action === "online") {
      if (!owner || ended) return fail(403);
      const term =
        typeof body.term === "string" ? body.term.trim().slice(0, 80) : "";
      return ok({
        users: await db.user.findMany({
          where: {
            ...eligible,
            id: { notIn: [uid, ...room.seats.map((s) => s.userId)] },
            ...(practice?{}:{presence:recent()}),
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { companyName: { contains: term, mode: "insensitive" } },
            ],
          },
          select: profile,
          take: 40,
          orderBy: { name: "asc" },
        }),
      });
    }
    if (action === "entry") {
      if (ended) return fail(403);
      try {
        return ok(
          await issueEntry(
            key,
            uid,
            actor.name + " · " + actor.companyName,
            room.expiresAt,practice,
          ),
        );
      } catch {
        return fail(503);
      }
    }
    if (ended && body.connected && !room.endedAt) await closeRoom(key,practice);
    return ok({
      practice,
      mentor: owner,
      invited: !owner,
      group: true,
      capacity,
      partner: room.host.name + " · " + room.host.companyName,
      open: true,
      canEnd: true,
      startTime: room.createdAt,
      endTime: room.expiresAt,
      ended,
      now,
      guests: owner
        ? room.seats.map(({ user: u }) => ({
            id: u.id,
            name: u.name,
            company: u.companyName,
          }))
        : [],
      journal:
        owner && ended && room.savedAt
          ? {
              topic: room.topic,
              advice: room.advice,
              nextSteps: room.nextSteps,
              updatedAt: room.savedAt,
              submittedAt: room.submittedAt,
            }
          : null,
    });
  }
  let target = 0;
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM ${table(db,"InstantRoom")} WHERE id=${id} FOR UPDATE`;
    const room = await tx.instantRoom.findUnique({
      where: { id },
      include: { seats: true },
    });
    if (!room || room.hostId !== uid) return fail(403);
    const ended = room.endedAt || room.expiresAt <= new Date();
    if (action === "draft" || action === "submit") {
      if (!ended) return fail(403);
      if (room.submittedAt || room.savedAt?.toISOString() !== body.version)
        return fail(409);
      const { topic, advice, nextSteps } = body;
      if (
        [topic, advice, nextSteps].some(
          (v) =>
            typeof v !== "string" ||
            v.length > 4000 ||
            (action === "submit" && !v.trim()),
        ) ||
        topic.length > 150
      )
        return fail(400);
      const data = {
        topic: topic.trim(),
        advice: advice.trim(),
        nextSteps: nextSteps.trim(),
        submittedAt: action === "submit" ? now : null,
      };
      await tx.instantRoom.update({
        where: { id },
        data: { ...data, savedAt: now },
      });
      return ok({ journal: { ...data, updatedAt: now } });
    }
    if (ended) return fail(409);
    if (action === "end") {
      await tx.instantRoom.update({ where: { id }, data: { endedAt: now } });
      return ok({ ended: true });
    }
    if (
      action === "uninvite" &&
      valid(userId) &&
      room.seats.some((s) => s.userId === userId)
    ) {
      await tx.instantSeat.delete({
        where: { roomId_userId: { roomId: id, userId } },
      });
      return ok({ removed: true });
    }
    if (action !== "invite" || room.seats.length >= capacity - 1)
      return fail(400);
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!valid(userId) && (!email || email.length > 254)) return fail(400);
    const guest = await tx.user.findFirst({
      where: {
        ...eligible,
        ...(valid(userId)
          ? { id: userId,...(practice?{}:{presence:recent()}) }
          : { email: { equals: email, mode: "insensitive" } }),
      },
      select: { id: true },
    });
    if (
      !guest ||
      guest.id === uid ||
      room.seats.some((s) => s.userId === guest.id)
    )
      return fail(409);
    const sent = await tx.appNotice.count({
      where: {
        kind: { in: ["instant", "instantAccepted", "instantDeclined"] },
        meetingId: id,
        createdAt: { gt: new Date(Date.now() - 60000) },
      },
    });
    if (sent >= 10) return fail(429);
    target = guest.id;
    await tx.instantSeat.create({ data: { roomId: id, userId: target } });
    return ok({ invited: true });
  });
  if (result.ok) {
    if (action === "end") await closeRoom(key,practice);
    if (action === "uninvite")
      await media
        .removeParticipant(roomName(key,practice), String(userId))
        .catch(() => {});
    if (target) notify("instant", [target], id);
    if (action === "submit") notify("journal", "admins");
  }
  return result;
}
