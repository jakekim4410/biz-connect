"use server";
import { slotEnd } from "@/lib/meetingTime";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { currentId } from "@/lib/currentId";
import { activeDb } from "@/lib/practice";
import { notify } from "@/lib/notify";
import { confirmed, stages, reasons, type Option } from "./common";
import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;
const check: (ok: unknown) => asserts ok = (ok) => {
  if (!ok) throw Error("invalid");
};
async function active(tx: Tx, programId: number, ids: number[]) {
  const group = await tx.program.findFirst({
    where: { id: programId, archived: false },
    select: { id: true },
  });
  check(
    group &&
      (await tx.enrollment.count({
        where: { programId, status: "ACTIVE", userId: { in: ids } },
      })) === ids.length,
  );
}
async function available(
  tx: Tx,
  ids: number[],
  startTime: Date,
  endTime: Date,
) {
  check(startTime > new Date() && endTime > startTime);
  const conflict = await tx.meeting.findFirst({
    where: {
      status: { in: confirmed },
      OR: [
        { buyerId: { in: ids } },
        { sellerId: { in: ids } },
        { picId: { in: ids } },
        { videoInvites: { some: { userId: { in: ids } } } },
      ],
      timeSlot: { startTime: { lt: endTime }, endTime: { gt: startTime } },
    },
  });
  check(!conflict);
}
export async function change(_: string, form: FormData) {
  const db = await activeDb();
  const id = await currentId();
  const val = (k: string) => String(form.get(k) ?? "").trim();
  const num = (k: string) => Number(val(k));
  const op = val("op"),
    target = num("target"),
    programId = num("programId"),
    meetingId = num("meetingId");
  try {
    const notice = await db.$transaction(
      async (tx) => {
        const me = await tx.user.findFirst({
          where: { id, approvalStatus: "APPROVED" },
          select: { role: true },
        });
        check(me);
        const admin = me.role === "ADMIN";
        if (op === "access") {
          check(admin && target);
          const until = val("until");
          const paidUntil = until ? new Date(until + "T23:59:59.999Z") : null;
          check(!paidUntil || Number.isFinite(+paidUntil));
          const data = {
            paidUntil,
            verified: val("verified") === "yes",
            changedBy: id,
          };
          await tx.memberAccess.upsert({
            where: { userId: target },
            create: { userId: target, ...data },
            update: data,
          });
        } else if (op === "program") {
          check(admin && val("title") && /^#[0-9a-f]{6}$/i.test(val("color")));
          const data = {
            title: val("title").slice(0, 90),
            description: val("description").slice(0, 500),
            color: val("color"),
          };
          if (programId)
            await tx.program.update({ where: { id: programId }, data });
          else
            await tx.program.create({ data: { ...data, code: randomUUID() } });
        } else if (op === "archive") {
          check(admin);
          const archived = val("state") === "close";
          await tx.program.update({
            where: { id: programId },
            data: { archived },
          });
          if (archived)
            await tx.slotOffer.updateMany({
              where: { programId, state: "OPEN" },
              data: { state: "CLOSED" },
            });
        } else if (op === "join") {
          const group = await tx.program.findUnique({
            where: { code: val("code") },
          });
          check(!admin && group && !group.archived);
          await tx.enrollment.create({
            data: { userId: id, programId: group.id },
          });
        } else if (op === "approve") {
          const status = val("state");
          check(admin && ["ACTIVE", "BLOCKED"].includes(status));
          await tx.enrollment.update({
            where: { programId_userId: { programId, userId: target } },
            data: { status },
          });
          if (status === "BLOCKED")
            await tx.slotOffer.updateMany({
              where: {
                programId,
                state: "OPEN",
                OR: [{ senderId: target }, { recipientId: target }],
              },
              data: { state: "CLOSED" },
            });
        } else if (op === "outcome") {
          const m = await tx.meeting.findFirst({
            where: {
              id: meetingId,
              status: { in: confirmed },
              OR: [{ sellerId: id }, { buyerId: id }, { picId: id }],
            },
            include: { timeSlot: true, videoRoom: true },
          });
          check(
            m &&
              (m.videoRoom?.endedAt ||
                (m.timeSlot && m.timeSlot.endTime <= new Date())),
          );
          const stage = val("stage"),
            attended = stage !== "missed",
            rating = attended ? num("rating") : null;
          check(
            Object.hasOwn(stages, stage) &&
              (!attended ||
                (rating &&
                  Number.isInteger(rating) &&
                  rating >= 1 &&
                  rating <= 5)),
          );
          const data = {
            stage,
            attended,
            rating,
            nextStep: val("nextStep").slice(0, 400),
            due: val("due") ? new Date(val("due") + "T00:00:00Z") : null,
            done: val("done") === "yes",
          };
          await tx.outcome.upsert({
            where: { meetingId_userId: { meetingId, userId: id } },
            create: { meetingId, userId: id, ...data },
            update: data,
          });
        } else if (op === "interest" || op === "offer") {
          const peer = await tx.user.findFirst({
            where: {
              id: target,
              approvalStatus: "APPROVED",
              role: me.role === "SELLER" ? "BUYER" : "SELLER",
            },
            select: { companyName: true },
          });
          check(!admin && peer);
          if (op === "interest") {
            const state = val("state");
            check(["SAVE", "HIDE", "NONE"].includes(state));
            await tx.interest.upsert({
              where: { ownerId_targetId: { ownerId: id, targetId: target } },
              create: { ownerId: id, targetId: target, state },
              update: { state },
            });
            return;
          }
          if (programId) await active(tx, programId, [id, target]);
          const pair =
            me.role === "BUYER"
              ? { buyerId: id, sellerId: target }
              : { buyerId: target, sellerId: id };
          if (meetingId)
            check(
              await tx.meeting.findFirst({
                where: {
                  id: meetingId,
                  ...pair,
                  status: "REJECTED",
                  rejectionReason: { in: reasons },
                },
              }),
            );
          const slotIds = Array.from(new Set(form.getAll("slot").map(Number)));
          const requested = [
            ...new Set(form.getAll("privateTime").map(String).filter(Boolean)),
          ];
          check(
            slotIds.length + requested.length >= 1 &&
              slotIds.length + requested.length <= 3,
          );
          const slots = await tx.timeSlot.findMany({
            where: {
              id: { in: slotIds },
              status: "OPEN",
              OR: [{ buyerId: pair.buyerId }, { sellerId: pair.sellerId }],
            },
          });
          check(slots.length === slotIds.length);
          for (const s of slots)
            await available(tx, [id, target], s.startTime, s.endTime);
          const options = slots.map((s) => ({
            id: s.id,
            start: s.startTime.toISOString(),
            end: s.endTime.toISOString(),
            location: s.location ?? "",
          }));
          for (const [index, iso] of requested.entries()) {
            const start = new Date(iso),
              end = slotEnd(start, num("duration"));
            check(end);
            await available(tx, [id, target], start, end);
            options.push({
              id: -1 - index,
              start: start.toISOString(),
              end: end.toISOString(),
              location: "Online",
            });
          }
          const between = [
            { senderId: id, recipientId: target },
            { senderId: target, recipientId: id },
          ];
          await tx.slotOffer.updateMany({
            where: { OR: between, programId: programId || null, state: "OPEN" },
            data: { state: "REPLACED" },
          });
          await tx.slotOffer.create({
            data: {
              senderId: id,
              recipientId: target,
              options,
              slotIds,
              note: val("note").slice(0, 500),
              sourceId: meetingId || null,
              programId: programId || null,
            },
          });
          return { kind: "offer" as const, ids: [target] };
        } else if (op === "accept" || op === "close") {
          const o = await tx.slotOffer.findFirst({
            where: {
              id: num("offer"),
              state: "OPEN",
              OR: [{ senderId: id }, { recipientId: id }],
            },
            include: {
              sender: { select: { role: true, approvalStatus: true } },
            },
          });
          check(o);
          if (op === "close") {
            await tx.slotOffer.update({
              where: { id: o.id, state: "OPEN" },
              data: { state: "CLOSED" },
            });
            return {
              kind: "declined" as const,
              ids: [o.senderId === id ? o.recipientId : o.senderId],
            };
          }
          check(
            o.recipientId === id &&
              o.sender.approvalStatus === "APPROVED" &&
              o.sender.role === (me.role === "BUYER" ? "SELLER" : "BUYER") &&
              !admin,
          );
          if (o.programId) await active(tx, o.programId, [id, o.senderId]);
          const pair =
            me.role === "BUYER"
              ? { buyerId: id, sellerId: o.senderId }
              : { buyerId: o.senderId, sellerId: id };
          const option = (o.options as Option[]).find(
            (x) => x.id === num("slot"),
          );
          check(option);
          const s =
            option.id < 0
              ? await tx.timeSlot.create({
                  data: {
                    startTime: new Date(option.start),
                    endTime: new Date(option.end),
                    location: "Online",
                    slotOwner: o.sender.role,
                    ...(o.sender.role === "BUYER"
                      ? { buyerId: o.senderId }
                      : { sellerId: o.senderId }),
                  },
                })
              : await tx.timeSlot.findFirst({
                  where: {
                    id: num("slot"),
                    status: "OPEN",
                    OR: [
                      { buyerId: pair.buyerId },
                      { sellerId: pair.sellerId },
                    ],
                  },
                });

          check(
            s &&
              option &&
              option.start === s.startTime.toISOString() &&
              option.end === s.endTime.toISOString() &&
              option.location === (s.location ?? ""),
          );
          await available(tx, [id, o.senderId], s.startTime, s.endTime);
          await tx.timeSlot.update({
            where: { id: s.id, status: "OPEN" },
            data: { status: "CLOSED" },
          });
          const existing = await tx.meeting.findFirst({
            where: { ...pair, timeSlotId: s.id, status: "PENDING" },
          });
          const data = {
            ...pair,
            timeSlotId: s.id,
            status: "CONFIRMED",
            location: s.location,
            picId: s.buyerId ?? s.sellerId,
            proposal: o.note,
            requestedByRole: o.sender.role,
          };
          const meeting = existing
            ? await tx.meeting.update({
                where: { id: existing.id, status: "PENDING" },
                data: { ...data, proposal: existing.proposal || o.note },
              })
            : await tx.meeting.create({ data });
          const lost = await tx.meeting.updateManyAndReturn({
            where: { timeSlotId: s.id, status: "PENDING" },
            data: { status: "REJECTED", rejectionReason: "타기업 매칭" },
          });
          await tx.slotOffer.update({
            where: { id: o.id, state: "OPEN" },
            data: { state: "ACCEPTED", meetingId: meeting.id },
          });
          return {
            kind: "confirmed" as const,
            ids: [id, o.senderId],
            meetingId: meeting.id,
            retry: lost.map((m) =>
              s.slotOwner === "SELLER" ? m.buyerId : m.sellerId,
            ),
          };
        } else throw Error("invalid");
      },
      { isolationLevel: "Serializable", timeout: 15000 },
    );
    if (notice) {
      if (notice.kind === "confirmed" && notice.retry.length)
        notify("retry", notice.retry);
      notify(
        notice.kind,
        notice.ids,
        notice.kind === "confirmed" ? notice.meetingId : undefined,
      );
    }
  } catch {
    return "error";
  }
  for (const path of ["/hub", "/buyer", "/seller", "/admin"])
    revalidatePath(path);
  return "ok";
}
