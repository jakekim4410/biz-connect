import { after } from "next/server";
import { deliver, publicKey } from "./pushDelivery";
import { activeDb,isPractice } from "./practice";
import { labels, destination, type Kind } from "./noticeText";

export { publicKey };

export function notify(
  kind: Kind,
  ids: (number | null)[] | "admins",
  meetingId?: number,
) {
  const target=activeDb();
  after(async () => {
    try {
      const db=await target;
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
      if (kind !== "message")
        await db.appNotice.createMany({
          data: users.map((user) => ({ userId: user.id, kind, meetingId })),
        });
      if (isPractice(db)||!publicKey) return;
      await Promise.allSettled(
        users.flatMap((user) =>
          user.pushDevices.map(async (device) => {
            const payload = {
              body: labels[kind][user.preferredLanguage === "en" ? 1 : 0],
              url: destination(kind, meetingId ?? null, user.role),
              tag: kind + "-" + (meetingId ?? "account"),
            };
            await deliver(
              device,
              payload,
              ["message", "instant", "invitation"].includes(kind),
            );
          }),
        ),
      );
    } catch {
      console.warn("Notification storage unavailable");
    }
  });
}
