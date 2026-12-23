import {activeDb, reviewClient, isReviewer, practiceRole} from "@/lib/practice";
import { after } from "next/server";
import { currentId } from "@/lib/currentId";
import { deliver, publicKey } from "@/lib/pushDelivery";

export const maxDuration = 60;

export async function POST(request: Request) {
  const review = await isReviewer();
  if(await practiceRole() && !review)return new Response(null,{status:403});
  const reply = (status: number) => new Response(null, { status });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply(415);
  const { endpoint, action, testId, sample, shown, english } =
    (await request.json().catch(() => null)) ?? {};
  // A closed web app may have no session. A single-use random receipt can only
  // acknowledge this device's most recent sample and cannot retrieve any data.
  if (action === "receipt") {
    if (
      typeof testId !== "string" ||
      !(testId.length === 36 || (testId.startsWith("review:") && testId.length === 43)) ||
      !["chat", "invite"].includes(sample) ||
      typeof shown !== "boolean"
    )
      return reply(400);
    const field = sample === "chat" ? "testChat" : "testInvite";
    const receiptDb = testId.startsWith("review:") ? reviewClient() : await activeDb();
    await receiptDb.pushDevice.updateMany({
      where: {
        testId,
        testAt: { gte: new Date(Date.now() - 300000) },
        [field]: { in: ["queued", "accepted", "failed"] },
      },
      data: { [field]: shown ? "shown" : "blocked" },
    });
    return reply(204);
  }
  const db = await activeDb();
  const userId = await currentId();
  if (!userId) return reply(401);
  if (typeof endpoint !== "string" || endpoint.length > 2048) return reply(400);
  if (action === "status") {
    const device = await db.pushDevice.findFirst({
      where: { endpoint, userId },
      select: { testAt: true, testChat: true, testInvite: true },
    });
    return Response.json(
      { device },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (action !== "start") return reply(400);
  if (!publicKey) return reply(503);
  const id = (review ? "review:" : "") + crypto.randomUUID();
  const { count } = await db.pushDevice.updateMany({
    where: {
      endpoint,
      userId,
      OR: [{ testAt: null }, { testAt: { lt: new Date(Date.now() - 60000) } }],
    },
    data: {
      testAt: new Date(),
      testId: id,
      testChat: "queued",
      testInvite: "queued",
    },
  });
  if (!count) return reply(409);
  after(async () => {
    for (const sample of ["chat", "invite"] as const) {
      const chat = sample === "chat";
      await new Promise((resolve) => setTimeout(resolve, chat ? 20000 : 6000));
      const device = await db.pushDevice.findFirst({
        where: { endpoint, userId, testId: id },
      });
      if (!device) return;
      const body = english
        ? chat
          ? "Test · New chat message"
          : "Test · Meeting invitation"
        : chat
          ? "테스트 · 새 채팅 메시지"
          : "테스트 · 화상 미팅 초대";
      const result = await deliver(
        device,
        { body, tag: "test-" + sample, url: "/", testId: id, sample },
        true,
        db,
      );
      const field = chat ? "testChat" : "testInvite";
      await db.pushDevice.updateMany({
        where: { testId: id, [field]: "queued" },
        data: { [field]: result },
      });
    }
  });
  return reply(202);
}
