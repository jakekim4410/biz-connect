import { notify } from "@/lib/notify";
import { createHmac } from "node:crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { activeDb, table, isPractice } from "@/lib/practice";
import type { Prisma } from "@prisma/client";

import { media, closeRoom, issueEntry, roomName } from "@/lib/mediaServer";
import { capacity, extension, warningMs } from "@/lib/meetingTime";

const error = (status: number) => Response.json({ error: status }, { status });
const reply = (data: object) => Response.json(data, { headers: { "Cache-Control": "no-store" } });
const cleared = { offer: null, answer: null };
const closed = { ...cleared, mentorKey: null, guestKey: null };

function iceServers(uid: number): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: process.env.STUN_URL || "stun:stun.l.google.com:19302" }];
  const { TURN_URL, TURN_SHARED_SECRET } = process.env;
  if (TURN_URL && TURN_SHARED_SECRET) {
    const username = Math.floor(Date.now() / 1000) + 7200 + ":" + uid;
    const credential = createHmac("sha1", TURN_SHARED_SECRET).update(username).digest("base64");
    servers.push({ urls: TURN_URL.split(",").map(url => url.trim()), username, credential });
  }
  return servers;
}

export async function POST(request: Request) {
  const db = await activeDb();
  const practice=isPractice(db);
  const session = await getServerSession(authOptions);
  const uid = Number((session?.user as { id?: string })?.id);
  if (!uid) return error(401);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return error(415);
  const body = await request.json().catch(() => null);
  const { meetingId, action, key, peer, sdp } = body ?? {};
  if (!Number.isSafeInteger(meetingId) || meetingId <= 0 || meetingId > 2147483647) return error(400);
  const where = { meetingId };

  let recipients: number[] = [];
  let shouldClose = false;
  async function handle(tx: Prisma.TransactionClient) {
    // Serialize room resets and final submission against the same meeting.
    if (!["poll","load","entry"].includes(action)) {
      await tx.$queryRaw`SELECT id FROM ${table(db,"Meeting")} WHERE id = ${meetingId} FOR UPDATE`;
    }
    const m = await tx.meeting.findUnique({
      where: { id: meetingId },
      select: {
        buyerId: true, sellerId: true, status: true,
        seller: { select: { companyName: true } }, buyer: { select: { companyName: true } },
        pic: { select: { id: true, role: true, companyName: true } },
        timeSlot: { select: { startTime: true, endTime: true } },
        videoRoom: true,
        videoInvites: { select: { userId: true, user: { select: { name: true, companyName: true } } } },
        timeSlotId: true,
      },
    });
    if (!m?.timeSlot || !["CONFIRMED", "ACCEPTED"].includes(m.status)) return error(403);
    const mentorId = m.pic?.role === "BUYER" && m.pic.companyName === m.buyer.companyName ? m.pic.id : m.buyerId;
    const mentor = uid === mentorId;
    const invited = !mentor && uid !== m.sellerId;
    if (invited && (!media || !m.videoInvites.some(i => i.userId === uid))) return error(403);
    const actor = await tx.user.findUnique({ where: { id: uid }, select: { approvalStatus: true, role: true, name: true, companyName: true } });
    if (actor?.approvalStatus !== "APPROVED" || (!invited && actor.role !== (mentor ? "BUYER" : "SELLER"))) return error(403);

    const now = new Date();
    const { startTime, endTime } = m.timeSlot;
    const room = m.videoRoom;
    const ended = !!room?.endedAt || now >= endTime;
    const open = now.getTime() >= startTime.getTime() - 600000;
    const guests = m.videoInvites.map(i => ({ id: i.userId, name: i.user.name, company: i.user.companyName }));
    const snapshot = {
      mentor, invited, group: !!media, capacity: media ? capacity : 2,
      partner: invited ? m.buyer.companyName + " · " + m.seller.companyName : mentor ? m.seller.companyName : m.buyer.companyName,
      startTime, endTime, ended, open, canEnd: now >= startTime, now,
      guests: mentor ? guests : [],
    };
    if (action === "invite") {
      if (!mentor || !media || ended) return error(403);
      const email = typeof body.email === "string" ? body.email.trim() : "";
      if (!email || email.length > 254 || guests.length >= capacity - 2) return error(400);
      const guest = await tx.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" }, approvalStatus: "APPROVED" },
        select: { id: true, name: true, companyName: true },
      });
      if (!guest || [mentorId, m.sellerId, ...guests.map(g => g.id)].includes(guest.id)) return error(409);
      recipients = [guest.id];
      await tx.videoInvite.create({ data: { meetingId, userId: guest.id } });
      return reply({ ...snapshot, guests: [...guests, { id: guest.id, name: guest.name, company: guest.companyName }] });
    }
    if (action === "uninvite") {
      if (!mentor || ended || !guests.some(g => g.id === body.userId)) return error(403);
      await tx.videoInvite.delete({ where: { meetingId_userId: { meetingId, userId: body.userId } } });
      return reply({ ...snapshot, guests: guests.filter(g => g.id !== body.userId) });
    }
    if (action === "extend") {
      if (!mentor || !m.timeSlotId || ended || now < startTime || endTime.getTime() - now.getTime() > warningMs) return error(403);
      if (body.expectedEnd !== endTime.toISOString()) return error(409);
      const next = new Date(endTime.getTime() + extension * 60000);
      const ids = [...new Set([mentorId, m.buyerId, m.sellerId, ...guests.map(g => g.id)])];
      const conflict = await tx.timeSlot.findFirst({ where: {
        id: { not: m.timeSlotId }, status: { notIn: ["CANCELLED","CANCELED"] },
        startTime: { lt: next }, endTime: { gt: endTime },
        OR: [{buyerId: { in: ids }}, {sellerId: { in: ids }}, {
          meetings: { some: { status: { in: ["ACCEPTED","CONFIRMED"] }, OR: [
            { buyerId: { in: ids } }, {sellerId: { in: ids }}, {picId: { in: ids }},
            {videoInvites: {some: {userId: {in: ids}}}},
          ] } },
        }],
      }, select: { id: true } });
      if (conflict) return error(409);
      recipients = ids.filter(id => id !== uid);
      const result = await tx.timeSlot.updateMany({ where: { id: m.timeSlotId, endTime }, data: { endTime: next } });
      if (!result.count) return error(409);
      return reply({ ...snapshot, endTime: next });
    }
    if (action === "load") {
      shouldClose = !!body.connected && ended && !room?.endedAt;
      const journal = mentor && ended ? await tx.mentoringJournal.findFirst({
        where: { meetingId, authorId: uid },
      }) : null;
      return reply({ ...snapshot, journal });
    }
    if (action === "draft" || action === "submit") {
      if (!mentor || !ended) return error(403);
      const { topic, advice, nextSteps } = body;
      if ([topic, advice, nextSteps].some(v => typeof v !== "string" || v.length > 4000 ||
          (action === "submit" && !v.trim())) || topic.length > 150) return error(400);
      const old = await tx.mentoringJournal.findUnique({ where });
      if (old && (old.authorId !== uid || old.submittedAt || old.updatedAt.toISOString() !== body.version)) return error(409);
      const data = { topic: topic.trim(), advice: advice.trim(), nextSteps: nextSteps.trim(),
        submittedAt: action === "submit" ? now : null };
      const journal = await tx.mentoringJournal.upsert({
        where, create: { meetingId, authorId: uid, ...data }, update: data,
      });
      return reply({ journal });
    }
    if (action === "end") {
      if (!mentor || now < startTime || ended) return error(403);
      await tx.videoRoom.upsert({
        where, create: { meetingId, endedAt: now }, update: { ...closed, endedAt: now },
      });
      return reply({ ended: true });
    }
    if (!open) return error(403);
    if (ended) {
      if (room?.mentorKey || room?.guestKey) await tx.videoRoom.update({ where, data: closed });
      return reply({ ended: true });
    }
    if (media) {
      if (action !== "entry") return error(400);
      try {
        return reply(await issueEntry(meetingId, uid, actor.name + " · " + actor.companyName, endTime, practice));
      } catch {
        return error(503);
      }
    }
    const side = mentor ? "mentorKey" : "guestKey";
    const other = mentor ? "guestKey" : "mentorKey";
    if (action === "join") {
      const token = crypto.randomUUID();
      const data = { ...cleared, [side]: token };
      await tx.videoRoom.upsert({ where, create: { meetingId, ...data }, update: data });
      return reply({ key: token, iceServers: iceServers(uid) });
    }
    if (!room || !key || room[side] !== key) return error(409);
    if (action === "leave") {
      await tx.videoRoom.update({ where, data: { ...cleared, [side]: null } });
      return reply({ left: true });
    }
    if (action === "poll") return reply({ peer: room[other], sdp: mentor ? room.answer : room.offer });
    if (action !== "signal" || typeof sdp !== "string" || sdp.length > 65536 || !sdp.startsWith("v=0")) return error(400);
    if (!peer || peer !== room[other] || (mentor ? room.offer : !room.offer || room.answer)) return error(409);
    await tx.videoRoom.update({ where, data: mentor ? { offer: sdp } : { answer: sdp } });
    return reply({ ok: true });
  }
  const result = ["poll", "load", "entry"].includes(action) ? await handle(db) : await db.$transaction(handle);
  if (result.ok && action === "submit") notify("journal","admins",meetingId);
  if (result.ok && recipients.length) notify(action === "invite" ? "invitation" : "extended", recipients, meetingId);
  if (result.ok && media) {
    if (action === "end" || shouldClose) {
      await closeRoom(meetingId,practice);
    }
    if (action === "uninvite") {
      await media.removeParticipant(roomName(meetingId,practice), String(body.userId)).catch(() => {});
    }
  }
  return result;
}
