import {checkPending} from "@/lib/payments";
import {after} from "next/server";
import { notify } from "@/lib/notify";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    // Perform a simple query to keep Supabase active
    await db.user.count();
    // Clear stale signaling after the daily scheduled health check.
    if (
      process.env.CRON_SECRET &&
      request.headers.get("authorization") ===
        "Bearer " + process.env.CRON_SECRET
    ) {
      after(checkPending);
      const now = new Date();
      const day = 86400000;
      const midnight = new Date(now.toISOString().slice(0, 10));
      const [soon, due, sent] = await Promise.all([
        db.meeting.findMany({
          where: {
            status: { in: ["CONFIRMED", "ACCEPTED"] },
            timeSlot: { startTime: { gt: now, lte: new Date(+now + day) } },
          },
          select: { buyerId: true, sellerId: true, picId: true },
        }),
        db.outcome.findMany({
          where: {
            done: false,
            due: { gte: midnight, lt: new Date(+midnight + day) },
          },
          select: { userId: true },
        }),
        db.appNotice.findMany({
          where: {
            createdAt: { gte: midnight },
            kind: { in: ["reminder", "followup"] },
          },
          select: { userId: true, kind: true },
        }),
      ]);
      const remind = (kind: "reminder" | "followup", ids: number[]) => {
        const next = [...new Set(ids)].filter(
          (uid) => !sent.some((n) => n.userId === uid && n.kind === kind),
        );
        if (next.length) notify(kind, next);
      };
      remind(
        "reminder",
        soon.flatMap((m) => [m.buyerId, m.sellerId, m.picId ?? m.buyerId]),
      );
      remind(
        "followup",
        due.map((m) => m.userId),
      );
      await db.videoRoom.updateMany({
        where: {
          OR: [{ mentorKey: { not: null } }, { guestKey: { not: null } }],
          meeting: {
            OR: [
              { status: { notIn: ["CONFIRMED", "ACCEPTED"] } },
              { timeSlot: null },
              { timeSlot: { endTime: { lte: new Date() } } },
            ],
          },
        },
        data: { mentorKey: null, guestKey: null, offer: null, answer: null },
      });
    }
    return Response.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health check database error:", error);
    return Response.json(
      { status: "error", message: "Database connection failed" },
      { status: 500 },
    );
  }
}
