import { after } from "next/server";
import * as webpush from "web-push";
import { db } from "./db";
import { labels, destination, type Kind } from "./noticeText";

export const publicKey =
  process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT
    ? process.env.VAPID_PUBLIC_KEY
    : undefined;

export function notify(
  kind: Kind,
  ids: (number | null)[] | "admins",
  meetingId?: number,
) {
  after(async () => {
    try {
      let attendees: number[] | undefined;
      if (kind === "confirmed" && meetingId) {
        const meeting = await db.meeting.findUnique({
          where: { id: meetingId },
          select: {
            buyerId: true,
            sellerId: true,
            buyer: { select: { companyName: true } },
            pic: { select: { role: true, companyName: true, id: true } },
          },
        });
        if (!meeting) return;
        const mentor =
          meeting.pic?.role === "BUYER" &&
          meeting.pic.companyName === meeting.buyer.companyName
            ? meeting.pic.id
            : meeting.buyerId;
        attendees = [mentor, meeting.sellerId];
      }
      const users = await db.user.findMany({
        where:
          ids === "admins"
            ? { role: "ADMIN" }
            : {
                id: { in: attendees ?? ids.filter((id): id is number => !!id) },
              },
        select: {
          id: true,
          role: true,
          preferredLanguage: true,
          pushDevices: true,
        },
      });
      if (!users.length) return;
      if(kind !== "message") await db.appNotice.createMany({
        data: users.map((user) => ({ userId: user.id, kind, meetingId })),
      });
      if (!publicKey) return;
      const vapidDetails = {
        subject: process.env.VAPID_SUBJECT!,
        publicKey,
        privateKey: process.env.VAPID_PRIVATE_KEY!,
      };
      await Promise.allSettled(
        users.flatMap((user) =>
          user.pushDevices.map(async (device) => {
            const payload = {
              body: labels[kind][user.preferredLanguage === "en" ? 1 : 0],
              url: destination(kind, meetingId ?? null, user.role),
              tag: kind + "-" + (meetingId ?? "account"),
            };
            try {
              await webpush.sendNotification(
                {
                  endpoint: device.endpoint,
                  keys: { p256dh: device.p256dh, auth: device.auth },
                },
                JSON.stringify(payload),
                { vapidDetails, TTL: 1800, timeout: 8000 },
              );
            } catch (e) {
              if (
                [404, 410].includes((e as { statusCode: number }).statusCode)
              ) {
                await db.pushDevice.deleteMany({
                  where: { endpoint: device.endpoint, userId: user.id },
                });
              } else console.warn("Push delivery unavailable");
            }
          }),
        ),
      );
    } catch {
      console.warn("Notification storage unavailable");
    }
  });
}
